// The cubes in the hero: rounded boxes lit and shaded in a small WebGL shader.
// The .shape elements give position and size (see site.css), and show a flat
// stand-in when WebGL is missing.
(function () {
  const area = document.querySelector(".hero-area");
  const canvas = area && area.querySelector("canvas");
  if (!canvas) return;
  const shapes = [...area.querySelectorAll(".shape")];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TONES = { green: [0.09, 0.62, 0.3], mint: [0.7, 0.9, 0.77], white: [0.95, 0.97, 0.95] };

  const gl = canvas.getContext("webgl", {
    antialias: false,
    failIfMajorPerformanceCaveat: true, // no GPU: keep the flat stand-in
  });
  if (!gl) return;

  const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const FRAG = `
precision highp float;
uniform vec2 O;      // lower left corner of this cube's square
uniform float S;     // side of the square in pixels
uniform vec2 A;      // rotation
uniform vec3 C;      // colour
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float box(vec3 p){vec3 q=abs(p)-vec3(.56);return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.24;}
vec3 turn(vec3 p){p.yz=rot(A.x)*p.yz;p.xz=rot(A.y)*p.xz;return p;}
void main(){
  vec2 uv=(gl_FragCoord.xy-O)/S*2.-1.;
  vec3 ro=vec3(0.,0.,5.), rd=normalize(vec3(uv*1.7,-5.));
  vec3 o=turn(ro), d=turn(rd);
  float px=1.4/S, t=3., near=1e3, nt=3.;
  bool hit=false;
  for(int i=0;i<56;i++){
    float h=box(o+d*t);
    if(h/(px*2.)<near){near=h/(px*2.);nt=t;}
    if(h<px*.4){hit=true;nt=t;break;}
    t+=h;
    if(t>7.)break;
  }
  float alpha=hit?1.:1.-smoothstep(.2,1.,near);
  if(alpha<=0.){gl_FragColor=vec4(0.);return;}
  vec3 p=o+d*nt;
  vec2 e=vec2(.002,-.002);
  vec3 n=normalize(e.xyy*box(p+e.xyy)+e.yyx*box(p+e.yyx)+e.yxy*box(p+e.yxy)+e.xxx*box(p+e.xxx));
  vec3 light=normalize(turn(vec3(-.5,.75,.55)));
  vec3 fill=normalize(turn(vec3(.8,-.2,.5)));
  vec3 up=normalize(turn(vec3(0.,1.,0.)));
  float dif=max(dot(n,light),0.);
  float sky=.5+.5*dot(n,up);
  vec3 col=C*(.36+.2*sky+.52*dif+.14*max(dot(n,fill),0.));
  vec3 r=reflect(d,n);
  col+=pow(max(dot(r,light),0.),28.)*.38;                       // highlight
  col+=pow(1.-max(dot(n,-d),0.),3.)*vec3(.7,.95,.78)*.35;        // soft rim
  gl_FragColor=vec4(min(col,1.)*alpha,alpha);
}`;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const name of ["O", "S", "A", "C"]) U[name] = gl.getUniformLocation(program, name);

  let ratio = 1;
  let places = [];
  let raf = 0;
  let visible = true;

  function measure() {
    ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    places = shapes
      .map((node, i) => ({ node, i }))
      .filter(({ node }) => node.offsetWidth)
      .map(({ node, i }) => ({
        x: node.offsetLeft + node.offsetWidth / 2,
        y: node.offsetTop + node.offsetHeight / 2,
        size: node.offsetWidth,
        tone: TONES[node.dataset.tone] || TONES.green,
        i,
      }));
  }

  function draw(now) {
    raf = 0;
    const t = still ? 0 : (now || 0) / 1000;
    gl.disable(gl.SCISSOR_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    for (const { x, y, size, tone, i } of places) {
      // each cube floats and turns at its own pace
      const side = Math.round(size * 1.8 * ratio);
      const dx = Math.sin(t * (0.21 + i * 0.03) + i * 2.1) * 9;
      const dy = Math.sin(t * (0.38 + i * 0.05) + i * 1.3) * 15;
      const left = Math.round((x + dx) * ratio - side / 2);
      const bottom = Math.round(canvas.height - (y + dy) * ratio - side / 2);
      const spin = (i % 2 ? -1 : 1) * (0.16 + (i % 3) * 0.06);
      gl.viewport(left, bottom, side, side);
      gl.scissor(left, bottom, side, side);
      gl.uniform2f(U.O, left, bottom);
      gl.uniform1f(U.S, side);
      gl.uniform2f(U.A, 0.55 + Math.sin(t * 0.17 + i) * 0.5, 0.7 + i * 1.1 + t * spin);
      gl.uniform3fv(U.C, tone);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!still) run();
  }

  function run() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw);
  }

  function refresh() {
    measure();
    draw(performance.now());
  }

  area.classList.add("gl");
  refresh();
  new ResizeObserver(refresh).observe(area);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  }).observe(area);
  document.addEventListener("visibilitychange", run);
  canvas.addEventListener("webglcontextlost", () => {
    visible = false;
    area.classList.remove("gl");
  });
})();
