// Layer list (JSON) -> layered, editable PSD. Design-neutral: it only places what the manifest says.
// Pure ASCII on purpose: Photoshop on Windows may read non-ASCII script text with the wrong code page.
// ExtendScript is ES3: no let/const, arrow functions or template strings; bracket nested ternaries.
// Schema and pitfalls: references/photoshop-windows.md
(function () {
  var NO = DialogModes.NO, HERE = '', MM, M, BASE;
  function s2t(s) { return stringIDToTypeID(s); }
  function c2t(s) { return charIDToTypeID(s); }
  var PX = c2t('#Pxl'), PRC = c2t('#Prc'), PNT = c2t('#Pnt'), ANG = c2t('#Ang');
  function act() { return app.activeDocument.activeLayer; }
  function refActive() { var r = new ActionReference(); r.putEnumerated(c2t('Lyr '), c2t('Ordn'), c2t('Trgt')); return r; }
  function rgbD(c) { c = String(c).replace('#', ''); var d = new ActionDescriptor(); d.putDouble(c2t('Rd  '), parseInt(c.substr(0, 2), 16)); d.putDouble(c2t('Grn '), parseInt(c.substr(2, 2), 16)); d.putDouble(c2t('Bl  '), parseInt(c.substr(4, 2), 16)); return d; }
  function solidD(c) { var t = new ActionDescriptor(); t.putObject(c2t('Clr '), c2t('RGBC'), rgbD(c)); return t; }
  function find(p) { var f = new File(p); if (f.exists) return f; f = new File(BASE + '/' + p); return f.exists ? f : null; }

  // opacity 0-1; blend is any Photoshop string id: multiply, screen, overlay, softLight, linearDodge, darken, color ...
  function look(o) {
    if (o.opacity == undefined && !o.blend) return;
    var d = new ActionDescriptor(), t = new ActionDescriptor(); d.putReference(c2t('null'), refActive());
    if (o.opacity != undefined) t.putUnitDouble(c2t('Opct'), PRC, o.opacity * 100);
    if (o.blend) t.putEnumerated(c2t('Md  '), c2t('BlnM'), s2t(o.blend));
    d.putObject(c2t('T   '), c2t('Lyr '), t); executeAction(c2t('setd'), d, NO);
  }
  function clip() { var d = new ActionDescriptor(); d.putReference(c2t('null'), refActive()); executeAction(c2t('GrpL'), d, NO); }

  // ---- shapes ----
  function strokeD(o) {
    var s = new ActionDescriptor(), E = function (k, v) { s.putEnumerated(s2t(k), s2t(k), s2t(v)); };
    s.putInteger(s2t('strokeStyleVersion'), 2); s.putBoolean(s2t('strokeEnabled'), !!o.stroke); s.putBoolean(s2t('fillEnabled'), !!(o.fill || o.gradient));
    s.putUnitDouble(s2t('strokeStyleLineWidth'), PX, Math.max(1, (o.strokeWidth || .3) * MM)); s.putUnitDouble(s2t('strokeStyleLineDashOffset'), PNT, 0); s.putDouble(s2t('strokeStyleMiterLimit'), 100);
    E('strokeStyleLineCapType', 'strokeStyleButtCap'); E('strokeStyleLineJoinType', 'strokeStyleMiterJoin'); E('strokeStyleLineAlignment', 'strokeStyleAlignCenter');
    s.putBoolean(s2t('strokeStyleScaleLock'), false); s.putBoolean(s2t('strokeStyleStrokeAdjust'), false);
    var L = new ActionList(); if (o.dash) for (var i = 0; i < o.dash.length; i++) L.putUnitDouble(s2t('noneUnit'), o.dash[i]); s.putList(s2t('strokeStyleLineDashSet'), L);
    s.putEnumerated(s2t('strokeStyleBlendMode'), c2t('BlnM'), c2t('Nrml')); s.putUnitDouble(s2t('strokeStyleOpacity'), PRC, 100);
    s.putObject(s2t('strokeStyleContent'), s2t('solidColorLayer'), solidD(o.stroke || '#000000')); s.putDouble(s2t('strokeStyleResolution'), M.dpi); return s;
  }
  function boxD(o) {
    var s = new ActionDescriptor(), a = o.x * MM, b = o.y * MM, c = (o.x + o.w) * MM, d = (o.y + o.h) * MM;
    // mm rarely land on whole pixels; unsnapped square fills get soft edges and hairline gaps between neighbours
    if (o.type == 'rect' && !o.radius && !o.stroke) { a = Math.round(a); b = Math.round(b); c = Math.max(a + 1, Math.round(c)); d = Math.max(b + 1, Math.round(d)); }
    s.putUnitDouble(c2t('Top '), PX, b); s.putUnitDouble(c2t('Left'), PX, a); s.putUnitDouble(c2t('Btom'), PX, d); s.putUnitDouble(c2t('Rght'), PX, c); return s;
  }
  function gradD(o) { // gradient: { angle, stops: [[position 0-1, color, opacity 0-1], ...] }; angle -90 = top to bottom
    var g = new ActionDescriptor(), t = new ActionDescriptor(), C = new ActionList(), T = new ActionList(), S = o.gradient.stops;
    g.putString(c2t('Nm  '), 'gradient'); g.putEnumerated(c2t('GrdF'), c2t('GrdF'), c2t('CstS')); g.putDouble(c2t('Intr'), 4096);
    for (var i = 0; i < S.length; i++) {
      var c = new ActionDescriptor(), a = new ActionDescriptor(), p = Math.round(S[i][0] * 4096);
      c.putObject(c2t('Clr '), c2t('RGBC'), rgbD(S[i][1])); c.putEnumerated(c2t('Type'), c2t('Clry'), c2t('UsrS')); c.putInteger(c2t('Lctn'), p); c.putInteger(c2t('Mdpn'), 50); C.putObject(c2t('Clrt'), c);
      a.putUnitDouble(c2t('Opct'), PRC, (S[i][2] == undefined ? 1 : S[i][2]) * 100); a.putInteger(c2t('Lctn'), p); a.putInteger(c2t('Mdpn'), 50); T.putObject(c2t('TrnS'), a);
    }
    g.putList(c2t('Clrs'), C); g.putList(c2t('Trns'), T); t.putUnitDouble(c2t('Angl'), ANG, o.gradient.angle == undefined ? -90 : o.gradient.angle); t.putEnumerated(c2t('Type'), c2t('GrdT'), s2t(o.gradient.style || 'linear'));
    t.putUnitDouble(c2t('Scl '), PRC, 100); t.putBoolean(c2t('Algn'), true); t.putObject(c2t('Grad'), c2t('Grdn'), g); return t;
  }
  function shape(o) {
    var d = new ActionDescriptor(), r = new ActionReference(), u = new ActionDescriptor(); r.putClass(s2t('contentLayer')); d.putReference(c2t('null'), r);
    if (o.gradient) u.putObject(c2t('Type'), s2t('gradientLayer'), gradD(o)); else u.putObject(c2t('Type'), s2t('solidColorLayer'), solidD(o.fill || o.stroke || '#FFFFFF'));
    var b = boxD(o); if (o.radius) { b.putInteger(s2t('unitValueQuadVersion'), 1); var q = ['topRight', 'topLeft', 'bottomLeft', 'bottomRight']; for (var i = 0; i < 4; i++) b.putUnitDouble(s2t(q[i]), PX, o.radius * MM); }
    u.putObject(c2t('Shp '), o.type == 'ellipse' ? c2t('Elps') : c2t('Rctn'), b); u.putObject(s2t('strokeStyle'), s2t('strokeStyle'), strokeD(o));
    d.putObject(c2t('Usng'), s2t('contentLayer'), u); executeAction(c2t('Mk  '), d, NO); act().name = o.name; look(o);
  }

  // ---- point text: (x, y) is the baseline of the first line, size and leading in mm ----
  function styleD(o) {
    var s = new ActionDescriptor(); s.putString(s2t('fontPostScriptName'), o.font); s.putUnitDouble(c2t('Sz  '), PNT, o.size / 25.4 * 72);
    s.putBoolean(s2t('autoLeading'), !o.leading); if (o.leading) s.putUnitDouble(c2t('Ldng'), PNT, o.leading / 25.4 * 72); s.putInteger(c2t('Trck'), o.tracking || 0);
    // CJK: 'metrics' kerning squeezes full-width punctuation to half width
    s.putEnumerated(s2t('autoKern'), s2t('autoKern'), s2t(o.cjk ? 'manual' : 'metricsKern')); s.putObject(c2t('Clr '), c2t('RGBC'), rgbD(o.color || '#000000')); return s;
  }
  function text(o) {
    var str = o.text.replace(/\r?\n/g, '\r'); o.cjk = /[\u3000-\u30ff\u4e00-\u9fff\uff00-\uffef]/.test(str); var D = app.activeDocument, W = D.width.as('px'), H = D.height.as('px');
    var d = new ActionDescriptor(), r = new ActionReference(), t = new ActionDescriptor(), cp = new ActionDescriptor(); r.putClass(s2t('textLayer')); d.putReference(c2t('null'), r); t.putString(c2t('Txt '), str);
    cp.putUnitDouble(c2t('Hrzn'), PRC, o.x * MM / W * 100); cp.putUnitDouble(c2t('Vrtc'), PRC, o.y * MM / H * 100); t.putObject(c2t('TxtC'), c2t('Pnt '), cp);
    t.putEnumerated(c2t('Ornt'), c2t('Ornt'), c2t(o.vertical ? 'Vrtc' : 'Hrzn')); t.putEnumerated(s2t('antiAlias'), s2t('antiAliasType'), s2t('antiAliasSharp'));
    var L = new ActionList(), pos = 0, runs = o.runs || [[str.length, {}]], k; // runs: [[char count, { color, font, size, tracking }], ...], the last one takes the rest
    for (var i = 0; i < runs.length; i++) {
      var q = {}, a = new ActionDescriptor(), n = i == runs.length - 1 ? str.length : pos + runs[i][0]; for (k in o) q[k] = o[k]; for (k in runs[i][1]) q[k] = runs[i][1][k];
      a.putInteger(c2t('From'), pos); a.putInteger(c2t('T   '), n); a.putObject(c2t('TxtS'), c2t('TxtS'), styleD(q)); L.putObject(c2t('Txtt'), a); pos = n;
    }
    t.putList(c2t('Txtt'), L); var PL = new ActionList(), p = new ActionDescriptor(), ps = new ActionDescriptor(); p.putInteger(c2t('From'), 0); p.putInteger(c2t('T   '), str.length);
    ps.putEnumerated(c2t('Algn'), c2t('Alg '), c2t(o.align == 'center' ? 'Cntr' : (o.align == 'right' ? 'Rght' : 'Left'))); ps.putBoolean(s2t('hyphenate'), false); p.putObject(s2t('paragraphStyle'), s2t('paragraphStyle'), ps); PL.putObject(s2t('paragraphStyleRange'), p); t.putList(s2t('paragraphStyleRange'), PL);
    d.putObject(c2t('Usng'), s2t('textLayer'), t); executeAction(c2t('Mk  '), d, NO); act().name = o.name; look(o);
  }

  // ---- placed files: smart objects ----
  function quad() { // true corners including transparent margins; layer.bounds only covers visible pixels
    var r = new ActionReference(); r.putProperty(c2t('Prpr'), s2t('smartObjectMore')); r.putEnumerated(c2t('Lyr '), c2t('Ordn'), c2t('Trgt'));
    var m = executeActionGet(r).getObjectValue(s2t('smartObjectMore')).getList(s2t('transform')), o = []; for (var i = 0; i < 8; i++) o.push(m.getDouble(i)); return o;
  }
  function image(o) {
    if (o.fit == 'cover') { var fr = { type: o.shape == 'ellipse' ? 'ellipse' : 'rect', name: o.name + ' frame', x: o.x, y: o.y, w: o.w, h: o.h, fill: '#CCCCCC', radius: o.radius, stroke: o.stroke, strokeWidth: o.strokeWidth }; shape(fr); }
    var d = new ActionDescriptor(), f = find(o.file);
    if (/\.(ai|pdf)$/i.test(o.file)) { var a = new ActionDescriptor(); a.putEnumerated(s2t('selection'), s2t('pdfSelection'), s2t('page')); a.putInteger(s2t('pageNumber'), 1); a.putEnumerated(s2t('crop'), s2t('cropTo'), s2t('mediaBox')); d.putObject(s2t('as'), s2t('PDFGenericFormat'), a); }
    d.putPath(c2t('null'), f); d.putEnumerated(c2t('FTcs'), c2t('QCSt'), c2t('Qcsa')); executeAction(c2t('Plc '), d, NO);
    var l = act(), q = quad(), w = o.w * MM, h = o.h * MM, sx = w / (q[2] - q[0]), sy = h / (q[5] - q[1]); if (o.fit == 'cover') sx = sy = Math.max(sx, sy); if (o.fit == 'contain') sx = sy = Math.min(sx, sy);
    if (Math.abs(sx - 1) > .0004 || Math.abs(sy - 1) > .0004) { l.resize(sx * 100, sy * 100, AnchorPosition.TOPLEFT); q = quad(); }
    var fx = o.focus ? o.focus[0] : .5, fy = o.focus ? o.focus[1] : .5, dx = o.x * MM + (w - (q[2] - q[0])) * fx - q[0], dy = o.y * MM + (h - (q[5] - q[1])) * fy - q[1];
    if (Math.abs(dx) > .02 || Math.abs(dy) > .02) l.translate(new UnitValue(dx, 'px'), new UnitValue(dy, 'px')); l.name = o.name; look(o); if (o.fit == 'cover') clip();
  }

  // An empty placeholder keeps new layers inside the right group. Photoshop may turn that empty layer into the next
  // shape or text, so it can be gone already when we clean up.
  function draw(o, parent) {
    HERE = o.name || o.type; o.name = o.name || o.type;
    if (o.type == 'group') {
      var g = (parent || app.activeDocument).layerSets.add(), tmp = [], need = true, i; g.name = o.name;
      for (i = 0; i < o.children.length; i++) { var q = o.children[i]; if (q.type == 'group') { draw(q, g); need = true; } else { if (need) { var t = g.artLayers.add(); t.name = '__tmp'; tmp.push(t); need = false; } draw(q, g); } }
      for (i = 0; i < tmp.length; i++) try { if (tmp[i].name == '__tmp') tmp[i].remove(); } catch (e) { }
      if (o.opacity != undefined) g.opacity = o.opacity * 100; if (o.hidden) g.visible = false; return;
    }
    if (o.type == 'rect' || o.type == 'ellipse') shape(o); else if (o.type == 'text') text(o); else if (o.type == 'image') image(o); else throw new Error('unknown layer type: ' + o.type);
    if (o.clip) clip(); if (o.hidden) act().visible = false;
  }

  function each(L, fn) { for (var i = 0; i < L.length; i++) { fn(L[i]); if (L[i].children) each(L[i].children, fn); } }
  function main(path) {
    var mf = new File(path), out = [], log = null, D = null, i, k, was = app.documents.length ? app.activeDocument : null, ru = app.preferences.rulerUnits, tu = app.preferences.typeUnits, dd = app.displayDialogs, t0 = new Date().getTime();
    function say(s) { out.push(s); if (log) log.writeln(s); }
    mf.encoding = 'UTF-8'; if (!mf.open('r')) return 'ERROR cannot read manifest: ' + path; var js = mf.read(); mf.close(); BASE = mf.parent.fsName.replace(/\\/g, '/');
    try {
      M = eval('(' + js.replace(/^\uFEFF/, '') + ')'); MM = M.dpi / 25.4; var o = new File(/^([A-Za-z]:|\/|\\)/.test(M.out) ? M.out : BASE + '/' + M.out);
      log = new File(o.fsName + '.log.txt'); log.encoding = 'UTF-8'; if (!log.open('w')) { log = null; throw new Error('output folder does not exist: ' + o.fsName); }
      app.preferences.rulerUnits = Units.PIXELS; app.preferences.typeUnits = TypeUnits.POINTS; app.displayDialogs = NO;
      // check everything before touching Photoshop: overwrite, same-name documents, fonts, files
      if (o.exists && !M.overwrite) throw new Error('output already exists, it may contain manual edits. Pick another name or set "overwrite": true: ' + o.fsName);
      for (i = 0; i < app.documents.length; i++) if (app.documents[i].name == o.displayName) throw new Error('a document with the same name is open: ' + o.displayName);
      var F = {}, bad = {}, n = 0; for (i = 0; i < app.fonts.length; i++) F[app.fonts[i].postScriptName] = 1;
      each(M.layers, function (q) { if (q.type == 'text') { var fs = [q.font], j; for (j = 0; q.runs && j < q.runs.length; j++) if (q.runs[j][1].font) fs.push(q.runs[j][1].font); for (j = 0; j < fs.length; j++) if (!F[fs[j]]) bad['font not installed: ' + fs[j]] = 1; } if (q.type == 'image' && !find(q.file)) bad['file not found: ' + q.file] = 1; });
      for (k in bad) { say(k); n++; } if (n) throw new Error(n + ' missing item(s), nothing was built');

      D = app.documents.add(new UnitValue(Math.round(M.size[0] * MM), 'px'), new UnitValue(Math.round(M.size[1] * MM), 'px'), M.dpi, 'board', NewDocumentMode.RGB, DocumentFill.WHITE, 1, BitsPerChannelType.EIGHT, 'sRGB IEC61966-2.1'); var bg = D.layers[0], G = M.guides || {};
      for (i = 0; G.x && i < G.x.length; i++) D.guides.add(Direction.VERTICAL, new UnitValue(G.x[i] * MM, 'px')); for (i = 0; G.y && i < G.y.length; i++) D.guides.add(Direction.HORIZONTAL, new UnitValue(G.y[i] * MM, 'px'));
      for (i = 0; i < M.layers.length; i++) { D.activeLayer = D.layers[0]; draw(M.layers[i], null); say('done ' + M.layers[i].name); }
      if (M.layers.length) try { bg.remove(); } catch (e) { }
      if (/\.psb$/i.test(o.name)) { var a = new ActionDescriptor(), b = new ActionDescriptor(); b.putBoolean(s2t('maximizeCompatibility'), true); a.putObject(c2t('As  '), c2t('Pht8'), b); a.putPath(c2t('In  '), o); a.putBoolean(c2t('Cpy '), true); a.putBoolean(c2t('LwCs'), true); executeAction(c2t('save'), a, NO); }
      else { var p = new PhotoshopSaveOptions(); p.layers = true; p.embedColorProfile = true; D.saveAs(o, p, true, Extension.LOWERCASE); }
      if (M.preview) { var pg = new PNGSaveOptions(); pg.compression = 3; D.saveAs(new File(/^([A-Za-z]:|\/|\\)/.test(M.preview) ? M.preview : BASE + '/' + M.preview), pg, true, Extension.LOWERCASE); }
      D.close(SaveOptions.DONOTSAVECHANGES); D = null;
      // reopen and really edit one text layer, then discard
      D = app.open(o); var c = {}, tx = null, used = {}; (function w(P) { for (var i = 0; i < P.layers.length; i++) { var l = P.layers[i], k = l.typename == 'LayerSet' ? 'GROUP' : String(l.kind).replace('LayerKind.', ''); c[k] = (c[k] || 0) + 1; if (k == 'GROUP') w(l); if (k == 'TEXT') { used[l.textItem.font] = 1; tx = tx || l; } } })(D);
      var r = []; for (k in c) r.push(k + ' ' + c[k]); say('layers: ' + r.join(', ')); r = []; for (k in used) r.push(k); say('fonts: ' + r.join(', '));
      if (tx) { tx.textItem.contents = 'edit test'; say('text editable after reopen: ' + (tx.textItem.contents == 'edit test' ? 'yes' : 'NO')); }
      say('ALL DONE ' + ((new Date().getTime() - t0) / 1000).toFixed(0) + 's ' + o.fsName);
    } catch (e) { say('ERROR ' + e.message + ' (script line ' + e.line + (HERE ? ', layer "' + HERE + '"' : '') + ')'); }
    // only ever close the document this script created; never save, change or close the user's own
    if (D) try { D.close(SaveOptions.DONOTSAVECHANGES); } catch (e) { say('could not close own document: ' + e); }
    if (was) try { app.activeDocument = was; } catch (e) { }
    app.preferences.rulerUnits = ru; app.preferences.typeUnits = tu; app.displayDialogs = dd; if (log) log.close(); return out.join('\n');
  }
  var P = $.global.BOARD_MANIFEST, ask = !P; if (ask) { var pick = File.openDialog('Choose the board manifest (.json)'); P = pick ? pick.fsName : null; }
  $.global.BOARD_MANIFEST = null; $.global.BOARD_RESULT = P ? main(P) : 'cancelled'; if (ask) alert($.global.BOARD_RESULT.substr(-900));
})();
$.global.BOARD_RESULT;
