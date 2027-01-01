// Perspective zones shared by the two card battle screens.
window.DuelMat = (() => {
  const row = (y0, y1, top, bottom) => top.slice(0, 5).map((x, i) => [[x, y0], [top[i + 1], y0], [bottom[i + 1], y1], [bottom[i], y1]]);
  const quad = (x0, x1, y0, x2, x3, y1) => [[x0, y0], [x1, y0], [x3, y1], [x2, y1]];
  // (A point in a quad: u across it, v down it.)
  function at(q, u, v) {
    const tx = q[0][0] + (q[1][0] - q[0][0]) * u, ty = q[0][1] + (q[1][1] - q[0][1]) * u;
    const bx = q[3][0] + (q[2][0] - q[3][0]) * u, by = q[3][1] + (q[2][1] - q[3][1]) * u;
    return [tx + (bx - tx) * v, ty + (by - ty) * v];
  }
  const centre = (q) => at(q, 0.5, 0.5);
  function shape(g, q, u0, u1, v0, v1, fill, dy) {
    const pts = [at(q, u0, v0), at(q, u1, v0), at(q, u1, v1), at(q, u0, v1)];
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, Math.round(x), Math.round(y) + (dy || 0)));
    g.closePath(); g.fillStyle = fill; g.fill();
  }
  return {row,quad,at,centre,shape};
})();
