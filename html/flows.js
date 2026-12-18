(function () {
  var RADIUS = 14;

  function parse(d) {
    var re = /([MHV])\s*(-?\d+(?:\.\d+)?)(?:[\s,]+(-?\d+(?:\.\d+)?))?/g;
    var pts = [];
    var x = 0;
    var y = 0;
    var m;
    var firstMove = true;
    while ((m = re.exec(d)) !== null) {
      var v = parseFloat(m[2]);
      if (m[1] === 'M') {
        if (m[3] === undefined || !firstMove) return null;
        x = v;
        y = parseFloat(m[3]);
        firstMove = false;
      } else if (m[1] === 'H') {
        x = v;
      } else {
        y = v;
      }
      pts.push([x, y]);
    }
    return pts;
  }

  function dedupe(pts) {
    var out = [];
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var q = out[out.length - 1];
      if (!q || q[0] !== p[0] || q[1] !== p[1]) out.push(p);
    }
    return out;
  }

  function unit(a, b) {
    var dx = b[0] - a[0];
    var dy = b[1] - a[1];
    var len = Math.sqrt(dx * dx + dy * dy);
    return { x: dx / len, y: dy / len, len: len };
  }

  function round(pts) {
    if (pts.length < 3) return null;
    var d = 'M' + pts[0][0] + ' ' + pts[0][1];
    for (var i = 1; i < pts.length - 1; i++) {
      var a = pts[i - 1];
      var b = pts[i];
      var c = pts[i + 1];
      var u = unit(a, b);
      var w = unit(b, c);
      if (u.x === w.x && u.y === w.y) {
        d += ' L' + b[0] + ' ' + b[1];
        continue;
      }
      var r = Math.min(RADIUS, u.len / 2, w.len / 2);
      var sx = b[0] - u.x * r;
      var sy = b[1] - u.y * r;
      var ex = b[0] + w.x * r;
      var ey = b[1] + w.y * r;
      d += ' L' + sx + ' ' + sy + ' Q' + b[0] + ' ' + b[1] + ' ' + ex + ' ' + ey;
    }
    var last = pts[pts.length - 1];
    d += ' L' + last[0] + ' ' + last[1];
    return d;
  }

  var paths = document.querySelectorAll('svg.flow path.ar, svg.flow path.ln, svg.flow path.ar-r');
  for (var i = 0; i < paths.length; i++) {
    var el = paths[i];
    var d = el.getAttribute('d');
    if (!d || /[^MHV\d\s.\-]/.test(d)) continue;
    var pts = parse(d);
    if (!pts) continue;
    var rounded = round(dedupe(pts));
    if (rounded) el.setAttribute('d', rounded);
  }
})();
