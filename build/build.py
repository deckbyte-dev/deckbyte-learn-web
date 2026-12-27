"""Build the site into dist/ from content/, data/ and templates/.

    uv run build/build.py
"""

import hashlib
import json
import re
import shutil
import sys
from datetime import date
from pathlib import Path

import frontmatter
import markdown
import yaml
from jinja2 import Environment, FileSystemLoader, ChainableUndefined
from markupsafe import Markup

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
DIST = ROOT / "dist"
SECTION_FIELDS = {
    "hero": ["heading"],
    "featured_courses": ["button", "heading"],
    "steps": ["heading", "items"],
    "faq": ["heading", "items"],
    "cta": ["heading"],
    "story": ["heading"],
    "features": ["heading", "items"],
    "team": ["heading", "people"],
}
SLUG = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*")


class BuildError(Exception):
    pass


def md(text) -> Markup:
    return Markup(markdown.markdown(str(text)))


def words(text) -> Markup:
    """Wrap each word so CSS can bring them in one by one. Words between
    asterisks (*Sell it.*) also get the accent class `hl`."""
    out, accent = [], False
    for i, word in enumerate(str(text).split()):
        clean = word.strip("*")
        if word.startswith("*"):
            accent = True
        out.append(Markup('<span class="{}" style="--i:{}">{}</span>').format("w hl" if accent else "w", i, clean))
        if word.endswith("*") and clean:
            accent = False
    return Markup(" ").join(out)


def load(path: Path, required=()) -> dict:
    """One markdown file: front matter keys plus `html` for the body."""
    if not path.is_file():
        raise BuildError(f"missing file: {path.relative_to(ROOT)}")
    try:
        post = frontmatter.load(path)
    except yaml.YAMLError as exc:
        raise BuildError(f"{path.relative_to(ROOT)}: front matter is not valid YAML\n{exc}") from None
    doc = dict(post.metadata)
    missing = [key for key in required if not doc.get(key)]
    if missing:
        raise BuildError(f"{path.relative_to(ROOT)}: missing {', '.join(missing)}")
    doc["html"] = markdown.markdown(post.content)
    if "slug" in doc:
        doc["course_slug"] = str(doc["slug"])
    doc["slug"] = path.stem
    return doc


def thumbnail_src(name: str, where: Path) -> str:
    """A full https link is used as it is, otherwise a file in static/course-thumbnails/."""
    if str(name).startswith("https://"):
        return str(name)
    image = f"static/course-thumbnails/{name}"
    if not (ROOT / image).is_file():
        raise BuildError(f"{where}: thumbnail not found: {image}")
    return image


def load_featured() -> list[dict]:
    """Every file in content/home/featured-courses/, newest first. Like blog posts:
    add a file and build. The file name is the course slug unless `slug` is set."""
    courses = []
    for path in sorted((CONTENT / "home/featured-courses").glob("*.md")):
        course = load(path, ["title", "date", "thumbnail"])
        if course.get("show", True) is False:
            continue
        where = path.relative_to(ROOT)
        course.setdefault("course_slug", path.stem)
        if not SLUG.fullmatch(course["course_slug"]):
            raise BuildError(f"{where}: slug must be lowercase letters, digits and hyphens")
        course["date"] = str(course["date"])
        try:
            date.fromisoformat(course["date"])
        except ValueError:
            raise BuildError(f"{where}: date must look like 2026-12-05") from None
        course["thumbnail"] = thumbnail_src(course["thumbnail"], where)
        courses.append(course)
    courses.sort(key=lambda c: c["date"], reverse=True)
    slugs = [c["course_slug"] for c in courses]
    repeated = sorted({slug for slug in slugs if slugs.count(slug) > 1})
    if repeated:
        raise BuildError(f"featured course listed twice: {', '.join(repeated)}")
    return courses


def load_courses(instructors: dict) -> list[dict]:
    courses = []
    for path in sorted((CONTENT / "courses").glob("*.md")):
        course = load(path, ["title"])
        where = path.relative_to(ROOT)
        if not SLUG.fullmatch(course["slug"]):
            raise BuildError(f"{where}: file name must be lowercase letters, digits and hyphens")
        key = course.get("instructor")
        if key and key not in instructors:
            raise BuildError(f"{where}: unknown instructor '{key}'")
        courses.append(course)
    return courses


def course_data(courses: list[dict], instructors: dict, site: dict) -> str:
    """js/data.js: what the course pages need beyond the API."""
    headings = [("learn", "What you will learn"), ("who", "Who this is for"), ("need", "What you need")]
    catalog = {
        c["slug"]: {
            "summary": c.get("summary", ""),
            "language": c.get("language", ""),
            "duration": c.get("duration", ""),
            "sections": [{"title": title, "items": c[key]} for key, title in headings if c.get(key)],
            "instructor": instructors.get(c.get("instructor")),
        }
        for c in courses
    }
    return (
        "// Written by build/build.py from content/courses/ and data/. Do not edit.\n"
        f"const WHATSAPP_NUMBER = {json.dumps(str(site['whatsapp_number']))};\n"
        f"const CATALOG = {json.dumps(catalog, ensure_ascii=False, indent=2)};\n"
    )


def sections_of(folder: Path, instructors: dict) -> list[dict]:
    sections = []
    for path in sorted((folder / "sections").glob("[0-9]*.md")):
        section = load(path, ["type"])
        if section.get("show", True) is False:
            continue
        where, kind = path.relative_to(ROOT), section["type"]
        if kind not in SECTION_FIELDS:
            raise BuildError(f"{where}: unknown section type '{kind}'")
        missing = [key for key in SECTION_FIELDS[kind] if not section.get(key)]
        if missing:
            raise BuildError(f"{where}: missing {', '.join(missing)}")
        for key in section.get("people", []):
            if key not in instructors:
                raise BuildError(f"{where}: unknown instructor '{key}'")
        sections.append(section)
    return sections


def write_server_files(site: dict, paths: list[str]) -> None:
    """robots.txt, sitemap.xml and the two Cloudflare Pages files."""
    url = site["url"]
    (DIST / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {url}/sitemap.xml\n", encoding="utf-8")
    urls = "".join(f"  <url><loc>{url}/{path}</loc></url>\n" for path in sorted(paths))
    (DIST / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n',
        encoding="utf-8",
    )
    # One course page serves every course: /course/<slug> is rewritten to it.
    # The target has no .html: Cloudflare answers a rewrite to /course.html with
    # a redirect to /course, and the course name in the address is lost.
    (DIST / "_redirects").write_text("/course/* /course 200\n", encoding="utf-8")

    api, google = site["api_url"], "https://accounts.google.com/gsi"
    csp = "; ".join([
        "default-src 'self'",
        f"script-src 'self' {google}/client https://static.cloudflareinsights.com",  # and its web analytics
        f"style-src 'self' 'unsafe-inline' {google}/style",
        "img-src 'self' data: https:",
        "font-src 'self'",
        f"connect-src 'self' {api} {google}/ https://cloudflareinsights.com",
        f"frame-src https: {google}/",  # lesson videos come from the video host, so any https page
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
    ])
    (DIST / "_headers").write_text(
        "/*\n"
        "  X-Content-Type-Options: nosniff\n"
        "  X-Frame-Options: DENY\n"
        "  Referrer-Policy: strict-origin-when-cross-origin\n"
        "  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()\n"
        f"  Content-Security-Policy: {csp}\n"
        "\n"
        # css and js are always asked for with ?v=<hash>, so a change gets a new address
        "/css/*\n  Cache-Control: public, max-age=31536000, immutable\n"
        "/js/*\n  Cache-Control: public, max-age=31536000, immutable\n"
        "/static/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n",
        encoding="utf-8",
    )


def build() -> int:
    site = yaml.safe_load((ROOT / "data/site.yaml").read_text(encoding="utf-8"))
    instructors = yaml.safe_load((ROOT / "data/instructors.yaml").read_text(encoding="utf-8"))
    courses = load_courses(instructors)

    env = Environment(
        loader=FileSystemLoader(ROOT / "templates"),
        autoescape=True,
        trim_blocks=True,
        lstrip_blocks=True,
        undefined=ChainableUndefined,
    )
    env.filters.update(md=md, words=words)
    env.globals.update(
        site=site,
        instructors=instructors,
        featured=load_featured(),
        wa=f"https://wa.me/{site['whatsapp_number']}",
    )

    # Empty dist/ but keep the folder, so a running ./dev.sh server survives.
    DIST.mkdir(exist_ok=True)
    for old in DIST.iterdir():
        shutil.rmtree(old) if old.is_dir() else old.unlink()
    for folder in ("css", "js", "static"):
        shutil.copytree(ROOT / folder, DIST / folder, ignore=shutil.ignore_patterns("README.txt"))
    for name in ("favicon.ico", "apple-touch-icon.png", "site.webmanifest"):
        shutil.copy(ROOT / "static/images/brand" / name, DIST / name)
    (DIST / "js/data.js").write_text(course_data(courses, instructors, site), encoding="utf-8")

    # Browsers keep css and js for hours but always recheck the pages. The version
    # in the address stops a new page from running with an old file.
    env.globals["versions"] = {
        path.relative_to(DIST).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()[:8]
        for folder in ("css", "js")
        for path in sorted((DIST / folder).glob("*"))
    }

    count = 0

    indexed = []  # pages for sitemap.xml

    def write(name, template, page, *, title=None, scripts=(), root=None, **extra):
        nonlocal count
        path = "" if name == "index.html" else name
        if not extra.get("noindex"):
            indexed.append(path)
        html = env.get_template(template).render(
            name=name,
            page=page,
            html=page.get("html", ""),
            title=title or page["seo_title"],
            description=page.get("seo_description", ""),
            scripts=list(scripts),
            # 404 and course pages are served from other paths, so they use absolute links
            root=root if root is not None else ("/" if name == "404.html" else ""),
            page_url=f"{site['url']}/{path}",
            **extra,
        )
        (DIST / name).write_text(html, encoding="utf-8")
        count += 1

    seo = ["seo_title", "seo_description"]
    organization = {
        "@context": "https://schema.org",
        "@type": "Organization",
        "name": site["legal_name"],
        "url": site["url"],
        "logo": f"{site['url']}/static/images/brand/icon-512.png",
        "email": site["email"],
        "telephone": site["phone_e164"],
        "sameAs": [href for href in site.get("social", {}).values() if href],
    }
    for name, folder in (("index.html", "home"), ("about.html", "about")):
        write(name, "page.html", load(CONTENT / folder / "index.md", seo),
              scripts=["catalog", "hero"] if folder == "home" else [],
              sections=sections_of(CONTENT / folder, instructors),
              jsonld=organization if folder == "home" else None)

    pages = CONTENT / "pages"
    write("courses.html", "courses.html", load(pages / "courses.md", seo + ["heading"]),
          scripts=["catalog", "courses"])
    # Served at /course/<slug> (see _redirects), so it needs absolute links. It is
    # behind the sign in, so it stays out of search results and the sitemap.
    write("course.html", "course.html", {}, title=f"Course | {site['name']}",
          root="/", noindex=True, base_scripts=["config", "data", "api", "app"],
          scripts=["catalog", "progress", "course"])
    write("contact.html", "contact.html", load(pages / "contact.md", seo + ["label", "heading", "intro"]))
    write("login.html", "login.html", load(pages / "login.md", ["seo_title", "heading", "phone_heading", "phone_text"]),
          scripts=["login"], noindex=True)
    write("404.html", "404.html", load(pages / "404.md", ["seo_title", "heading"]), noindex=True)

    for path in sorted((CONTENT / "legal").glob("*.md")):
        doc = load(path, ["title", "updated"])
        if doc.get("published", True) is False:
            continue
        updated = doc["updated"]
        if isinstance(updated, date):
            updated = f"{updated.day} {updated:%B %Y}"
        write(f"{path.stem}.html", "legal.html", doc, updated=updated)

    write_server_files(site, indexed)
    print(f"Build complete: {count} pages, {len(courses)} course file(s) in dist/")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(build())
    except BuildError as exc:
        print(f"ERROR  {exc}")
        sys.exit(1)
