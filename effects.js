/* DeckFX | 离线演示动效库
 * 在空白 HTML 中依次引入 effects.js、pages.js，使用一个有宽度的容器。
 * const view = DeckFX.mount(document.querySelector('#stage'), pages[7], {pages});
 * view.play(); view.pause(); view.seek(.5); view.resume(); view.speed(.5); view.stop();
 * const issues = DeckFX.lint(pages); // 可在本地 Node 中使用，无需 DOM
 * const report = DeckFX.check(pages);  // report[i].issues 列出字段路径与修复建议
 * const schema = DeckFX.rules();       // 给不能查看画面的模型读取
 * DeckFX.examples 记录效果、样例页码、操作说明与实现函数名。
 * 所有效果在当前文档内共享最多 40 个动画名额，同一时刻播放一个实例。
 * 不加载外部脚本，不需要网络。建议在独立空白页面使用，以免宿主样式影响画布。
 */
globalThis.DeckFX = (() => {
  'use strict';
  const $ = (q, root = document) => root.querySelector(q),
    $$ = (q, root = document) => Array.from(root.querySelectorAll(q));
  const enc = (x) =>
    String(x ?? '').replace(
      /[&<>"']/g,
      (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]
    );
  const pad = (n) => String(n).padStart(2, '0'),
    P = (n) => 'P' + pad(n);
  const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  // A manuscript is tagged out of band, so declarations stay pure JSON.
  // Marking a draft never modifies existing pages, source files or their objects.
  const manuscripts = new WeakSet();
  const customPage = (p) =>
    globalThis.document?.documentElement?.dataset.edition === 'manuscript' || manuscripts.has(p);
  function asManuscript(data) {
    if (!Array.isArray(data)) throw new TypeError('请传入页面数组');
    for (const item of data) if (item && typeof item === 'object') manuscripts.add(item);
    return data;
  }
  const detailed = [1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 14, 15, 17, 18, 19, 21, 22, 24, 26, 27, 29, 30, 31];
  const coreSet = [1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 14, 15, 18, 19];
  function provenance(n) {
    return n > 60
      ? '增页示例'
      : !detailed.includes(n)
        ? '框架补写'
        : [17, 19, 24].includes(n)
          ? '附录 A1，含补写行'
          : '附录 A1';
  }
  const MAXFX = 40,
    BEAT = 66,
    DUR = 640,
    EASE = 'cubic-bezier(.19,.8,.18,1)';
  const label = { OK: '完成', WARN: '关注', RISK: '风险', PLAN: '计划' };
  const layoutNames = {
    cover: '封面',
    toc: '目录',
    'section-divider': '章节隔页',
    'quad-page': '四象限',
    'big-table': '明细表',
    'kpi-page': '指标总览',
    'year-compare': '多期对照',
    'hl-compare': '得失对读',
    'kpi-hero': '核心大数',
    timeline: '时间轴',
    'image-hero': '全景图位',
    'org-chart': '组织架构',
    'flow-evolution': '阶段演进',
    'chart-insight': '数据与解读',
    'split-plates': '超限拆盘',
    'quote-page': '引语',
    closing: '展望收束',
    'action-plan': '行动计划',
    'component-page': '组件组合',
  };
  const usage = {
    cover: '汇报开场，提供英文眉题、组织、摘要与版本',
    toc: '按主题列出跳转目标，to 填已有页号',
    'section-divider': '开始新章节，填写章节序号、导语与关键结论',
    'quad-page': '四个并列主题，各说明结果、投入和待改进项',
    'big-table': '逐行查值，2 至 9 列，超过 15 行自动分盘',
    'kpi-page': '一个主指标，最多 11 个分指标',
    'year-compare': '横向比较各期结果或情景，保留一句结论',
    'hl-compare': '把两项进展与两项不足并排说明',
    'kpi-hero': '单个大数作为核心，搭配分项结果',
    timeline: '按先后列出节点，标记完成、关注、风险或计划',
    'image-hero': '保留指定比例图位，旁列最多 3 个数值',
    'org-chart': '一层组织分工，填职能与人数',
    'flow-evolution': '3 或 4 个阶段，按时间或步骤依次排列',
    'chart-insight': '填 series 自动绘图，或用 figures 放 1 至 4 张图及图注',
    'split-plates': '按业务分两组，每组到 15 行自动续盘',
    'quote-page': '一段引语、一句解释和主题词',
    closing: '给出 2 至 4 条年度展望及落款',
    'action-plan': '每项列出行动与复核依据',
    'component-page': '特殊内容从引语、数值、说明三个组件中选 2 至 3 个，按顺序自动编排',
  };
  const arr = (min, max, item) => ({ arrayOf: item, min, max }),
    opt = (inner) => ({ optional: inner }),
    choice = (...values) => ({ values });
  const metric = {
    label: 20,
    value: 18,
    sub: opt(38),
    delta: opt(20),
    verdict: choice('达标', '关注', '缺口'),
  };
  const cols = arr(2, 9, 40),
    rows = arr(1, 1500, arr(2, 9, 40)),
    article = { head: 40, body: 200 };
  const specs = {
    cover: { kicker: 54, subtitle: 58, org: 36, meta: arr(1, 4, 20) },
    toc: { sections: arr(2, 6, { t: 14, pages: 48, to: 'pos' }) },
    'section-divider': { no: 4, lead: 76, stat: 40, brief: opt(arr(2, 4, arr(3, 3, 32))) },
    'quad-page': { quads: arr(4, 4, { name: 12, kpi: 42, efforts: 150, gap: 64 }) },
    'big-table': { columns: cols, rows, footnote: opt(96) },
    'kpi-page': { hero: metric, satellites: arr(1, 11, metric) },
    'kpi-hero': { hero: metric, satellites: arr(1, 11, metric) },
    'year-compare': {
      graph: opt(choice('柱形', '折线')),
      focusRow: opt('pos'),
      columns: arr(3, 7, 24),
      rows: arr(1, 7, arr(3, 7, 26)),
      verdict_strip: 96,
    },
    'hl-compare': {
      labels: opt(arr(2, 2, 12)),
      highlights: arr(1, 2, article),
      lowlights: arr(1, 2, article),
    },
    timeline: { milestones: arr(1, 14, { when: 12, t: 22, d: 44, flag: choice(...Object.keys(label)) }) },
    'image-hero': {
      image: 'ratio',
      ref: opt(32),
      caption: 56,
      headings: opt(arr(5, 5, 16)),
      bench: opt(arr(1, 2, arr(5, 5, 20))),
      stats: arr(1, 3, { label: 18, value: 14 }),
    },
    'org-chart': { root: 18, boxes: arr(2, 5, { n: 10, p: 32, hc: 'count' }), edge_note: 36 },
    'flow-evolution': {
      stages: arr(3, 4, { yr: 10, t: 14, d: 66 }),
      strip: 84,
      audit: opt(arr(2, 3, arr(2, 2, 26))),
    },
    'chart-insight': {
      chart: 'ratio',
      figures: opt(arr(1, 4, { ref: 32, ratio: 'ratio', caption: 32 })),
      caption: opt(46),
      series: opt(arr(1, 3, { label: 12, start: 'count', end: 'count' })),
      unit: opt(12),
      insight: 200,
      callout: 64,
    },
    'split-plates': { groups: opt(arr(2, 2, 20)), columns: cols, rows_a: rows, rows_b: rows, badge: 82 },
    'quote-page': { quote: 40, sub: 72, tags: arr(1, 4, 14), evidence: opt(arr(2, 3, arr(2, 2, 28))) },
    closing: {
      headings: opt(arr(4, 4, 20)),
      lines: arr(2, 4, 52),
      signoff: 64,
      targets: opt(arr(2, 4, arr(4, 4, 32))),
    },
    'action-plan': { lead: 56, items: arr(2, 4, { key: 12, action: 54, check: 42, review: opt(26) }) },
    'component-page': { blocks: arr(2, 3, { type: choice('引语', '数值', '说明'), label: 22, text: 68 }) },
  };
  const problem = (path, kind, msg, fix) => ({ path, kind, msg, fix });
  function validate(p, index, total) {
    const errs = [],
      add = (path, msg, fix, kind = '包络') => errs.push(problem(path, kind, msg, fix));
    const path = 'pages[' + index + ']';
    function check(v, s, k) {
      if (s?.optional) {
        if (v !== undefined) check(v, s.optional, k);
        return;
      }
      if (typeof s === 'number') {
        if (
          typeof v !== 'string' ||
          !v.trim() ||
          [...v].length > s ||
          /[\x00-\x08\x0b\x0c\x0e-\x1f\u202a-\u202e\u2066-\u2069]/.test(v)
        )
          add(k, '需要 1 至 ' + s + ' 字的纯文本', '缩写、去除控制字符或拆页');
        else if (/<\/?[a-z][^>]*>|(?:javascript|data|https?|file):|url\s*\(/i.test(v))
          add(k, '不接受标签、脚本或链接', '只保留文字与业务数值', '禁用属性');
        return;
      }
      if (typeof s === 'string') {
        if (s === 'ratio') {
          const m = typeof v === 'string' && v.match(/^\[IMG ([1-9]\d?):([1-9]\d?)\]$/);
          if (!m || m[1] / m[2] < 1 || m[1] / m[2] > 21 / 9)
            add(k, '图位比例超界', '使用 [IMG 16:9] 等 1:1 到 21:9 的图位');
        } else if (!Number.isInteger(v) || v < (s === 'pos' ? 1 : 0) || v > 9999999)
          add(k, '数值格式错误', s === 'pos' ? '填正整数' : '填非负整数');
        return;
      }
      if (s.values) {
        if (!s.values.includes(v)) add(k, '未定义的取值', '可选 ' + s.values.join(' / '));
        return;
      }
      if (s.arrayOf) {
        if (!Array.isArray(v) || v.length < s.min || v.length > s.max) {
          add(k, '条目数量不合规', '请填写 ' + (s.min === s.max ? s.min : s.min + ' 至 ' + s.max) + ' 项');
          return;
        }
        v.forEach((e, i) => check(e, s.arrayOf, k + '[' + i + ']'));
        return;
      }
      if (!v || typeof v !== 'object' || Array.isArray(v)) {
        add(k, '缺少对象', '按原型示例填写字段');
        return;
      }
      for (const key of Object.keys(v))
        if (!Object.hasOwn(s, key))
          add(k + '.' + key, '包含未定义字段', '移除此字段，只填写原型中的内容', '禁用属性');
      for (const key of Object.keys(s)) check(v[key], s[key], k + '.' + key);
    }
    if (!p || typeof p !== 'object' || !Object.hasOwn(specs, p.layout) || typeof p.layout !== 'string') {
      add(path + '.layout', '找不到原型', '从手册选择已登记原型');
      return errs;
    }
    check(p, { pageNo: 'pos', layout: 24, title: 42, slots: specs[p.layout], notes: opt(600) }, path);
    if (p.pageNo !== index + 1) add(path + '.pageNo', '页号不连续', '改为 ' + (index + 1));
    if (!errs.length) {
      const s = p.slots;
      for (const name of ['rows', 'rows_a', 'rows_b'])
        if (s[name])
          s[name].forEach((r, i) => {
            if (r.length !== s.columns.length)
              add(
                path + '.slots.' + name + '[' + i + ']',
                '列数与表头不一致',
                '每行填写 ' + s.columns.length + ' 格'
              );
          });
      if (s.sections)
        s.sections.forEach((v, i) => {
          if (v.to > total)
            add(path + '.slots.sections[' + i + '].to', '目标页不存在', '填写 1 至 ' + total + ' 的页号');
        });
      if (s.series && s.figures)
        add(path + '.slots.figures', '图组和曲线占用同一槽位', '保留一组，其余内容移至下一页');
      if (s.figures && new Set(s.figures.map((f) => f.ref)).size !== s.figures.length)
        add(path + '.slots.figures', '图组引用重名', '每张图使用独立引用名');
      if (s.focusRow && s.focusRow > s.rows.length)
        add(path + '.slots.focusRow', '指定的指标不存在', '请填写从 1 开始的行号');
      if (s.items && s.items.some((x) => x.review) && s.items.some((x) => !x.review))
        add(path + '.slots.items', '牵头组与时点不完整', '请给每一项都填写 review 或统一省略');
      if (s.series && !s.unit) add(path + '.slots.unit', '缺少图表单位', '请注明计量单位');
    }
    return errs;
  }
  function plates(p) {
    const s = p.slots,
      items = [];
    function add(key, label) {
      for (let a = 0; a < s[key].length; a += 15)
        items.push({
          key,
          label,
          start: a,
          offset: (key === 'rows_b' ? s.rows_a.length : 0) + a,
          rows: s[key].slice(a, a + 15),
        });
    }
    if (p.layout === 'split-plates') {
      const g = s.groups || (customPage(p) ? ['第一组', '第二组'] : ['NPI-Bumping', 'NPI-Asy/FT']);
      add('rows_a', g[0]);
      add('rows_b', g[1]);
    } else if (p.layout === 'big-table') add('rows', '');
    else items.push({});
    return items;
  }
  function sections(data) {
    return data.filter((p) => p.layout === 'section-divider');
  }
  function chapter(data, num) {
    const from = sections(data)
      .filter((p) => p.pageNo <= num)
      .at(-1);
    if (customPage(data[num - 1])) return from ? from.title : '';
    if (num === 30) return '组织能力';
    if (num === 59 || num === 60) return '附录数据';
    if (num === 31) return '年度展望';
    if (num >= 4 && num <= 12) return '运营全景';
    return from ? from.title : '年度经营汇报';
  }
  const slot = (name, v, cls = '', tag = 'span', more = '') =>
    '<' +
    tag +
    ' data-slot="' +
    enc(name) +
    '"' +
    (cls ? ' class="' + cls + '"' : '') +
    ' ' +
    more +
    '>' +
    enc(v) +
    '</' +
    tag +
    '>';
  const mark = (v, k) => slot(k, v, 'verdict ' + ({ 达标: 'good', 关注: 'warn', 缺口: 'gap' }[v] || ''));
  function head(p) {
    return '<header>' + slot('title', p.title, '', 'h1', 'data-fx="up"') + '</header>';
  }
  function foot(p, data, ix, sz) {
    return (
      '<footer><div>' +
      (customPage(p)
        ? slot('source', '运营汇报', 'proof')
        : slot('source', '虚构数据', 'proof') + slot('origin', provenance(p.pageNo), 'origin')) +
      '</div><div>' +
      slot('section', chapter(data, p.pageNo)) +
      (sz > 1 ? slot('plate', '分盘 ' + (ix + 1) + ' / ' + sz, 'plate-status') : '') +
      slot('number', P(p.pageNo) + ' / ' + data.length, 'number') +
      '</div></footer>'
    );
  }

  function scene(type, key, variant = 0) {
    const id = 'art' + key;
    const u = (t) => 'url(#' + id + t + ')',
      C = '#ff9249',
      W = '#ffe2b1',
      D = '#031619',
      A = '#71c2b7',
      G = '#176261';
    const lg = (name, colors, coord = 'x1="0" y1="0" x2="1" y2=".35"') =>
      '<linearGradient id="' +
      id +
      name +
      '" ' +
      coord +
      '>' +
      colors
        .split(' ')
        .map((c, i, a) => '<stop offset="' + i / (a.length - 1) + '" stop-color="' + c + '"/>')
        .join('') +
      '</linearGradient>';
    const radial = (name, c, o = 1) =>
      '<radialGradient id="' +
      id +
      name +
      '"><stop stop-color="' +
      c +
      '" stop-opacity="' +
      o +
      '"/><stop offset="1" stop-color="' +
      c +
      '" stop-opacity="0"/></radialGradient>';
    const path = (d, stroke = 'none', w = 1, fill = 'none', ext = '') =>
      '<path d="' +
      d +
      '" stroke="' +
      stroke +
      '" stroke-width="' +
      w +
      '" fill="' +
      fill +
      '" ' +
      ext +
      '/>';
    const line = (d, c, w = 1, ext = '') => path(d, c, w, 'none', ext);
    const box = (x, y, w, h, f, edge = 'none', sw = 1, ext = '') =>
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" fill="' +
      f +
      '" stroke="' +
      edge +
      '" stroke-width="' +
      sw +
      '" ' +
      ext +
      '/>';
    const dot = (x, y, r, fill, edge = 'none', sw = 1) =>
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      r +
      '" fill="' +
      fill +
      '" stroke="' +
      edge +
      '" stroke-width="' +
      sw +
      '"/>';
    const ellipse = (x, y, rx, ry, fill, edge = 'none', sw = 1) =>
      '<ellipse cx="' +
      x +
      '" cy="' +
      y +
      '" rx="' +
      rx +
      '" ry="' +
      ry +
      '" fill="' +
      fill +
      '" stroke="' +
      edge +
      '" stroke-width="' +
      sw +
      '"/>';
    const group = (html, attr = '') => '<g ' + attr + '>' + html + '</g>';
    const tr = (x, y, s, html) =>
      group(html, 'transform="translate(' + x + ' ' + y + ') scale(' + s + ')"');
    const fx = (name, html, delay = 0) => group(html, 'data-fx="' + name + '" data-order="' + delay + '"');
    const gridPattern = (t, n, inner) =>
      '<pattern id="' +
      id +
      t +
      '" patternUnits="userSpaceOnUse" width="' +
      n +
      '" height="' +
      n +
      '">' +
      inner +
      '</pattern>';
    const metal =
      lg('metal', '#112e30 #78aaa2 #173e43 #091f23 #3c6e6c #163634 #87b1a5 #0e2628') +
      lg('gold', '#472214 #ed7a33 #fff3c2 #be5925 #652f18 #ce6126 #ffa352 #fff2bd #db7130') +
      lg('glass', '#07191c #27534f #45807a #163d40 #0d262a #0c282d #284d4b') +
      lg('side', '#113e3d #071515 #1c3633 #051417') +
      lg('amber', '#ff7b27 #ffaf5f #fff5cc #ffae5d #f67a23') +
      lg('ray', '#351c12 #ff812d #ffde98 #ff943a #55230f') +
      lg('edge', '#0c2b2b #63aea3 #e3ffea #588e87 #245453') +
      radial('sun', '#ff6a10', 0.72) +
      radial('light', '#ffcf82', 1) +
      radial('fade', '#001011', 0.96) +
      radial('sea', '#3f9287', 0.66) +
      radial('air', '#9affe6', 0.7) +
      gridPattern('hatch', 6, line('M1 0V6', '#78b6a9', 1.2)) +
      gridPattern('mesh', 32, box(0, 0, 32, 32, 'none', '#2b5f5b', 0.8) + dot(1, 1, 1.5, '#559488')) +
      gridPattern(
        'pads',
        26,
        dot(13, 13, 10, '#011315', '#598580', 1.5) + dot(13, 13, 7, u('metal')) + dot(11, 11, 3, '#9dd4c1')
      ) +
      gridPattern(
        'vias',
        30,
        dot(15, 15, 10, '#080f11', C, 1) + dot(15, 15, 7, u('gold')) + dot(13, 12, 2, W)
      ) +
      gridPattern(
        'dies',
        68,
        box(1, 1, 66, 66, 'none', '#69a99d', 1) +
          box(4, 4, 60, 60, 'none', '#042728', 2) +
          box(9, 9, 18, 48, u('hatch')) +
          box(30, 9, 28, 23, '#0c2223', G) +
          box(30, 35, 28, 22, u('mesh')) +
          line('M8 60H58M8 6H60', '#97bdb3', 1)
      ) +
      gridPattern(
        'silicon',
        120,
        box(0, 0, 120, 120, 'none', '#0a2527', 3) +
          box(4, 4, 112, 112, 'none', '#76afa2') +
          box(10, 10, 60, 22, u('hatch')) +
          box(10, 39, 60, 62, u('mesh'), '#6a9d90') +
          box(76, 10, 32, 91, u('hatch'), '#508077') +
          line('M22 52h34v36H22zM24 58h24v24H24z', A, 1)
      );
    const defs =
      '<defs>' + metal + '<clipPath id="' + id + 'disc">' + dot(0, 0, 515, 'white') + '</clipPath></defs>';
    const iso = (x, y, scale, stuff, angle = 36, slope = 0.445) =>
      group(
        stuff,
        'transform="translate(' +
          x +
          ' ' +
          y +
          ') scale(' +
          scale +
          ' ' +
          scale * slope +
          ') rotate(' +
          angle +
          ')"'
      );
    const glow = (x, y, s = 1) =>
      tr(
        x,
        y,
        s,
        ellipse(0, 0, 150, 60, u('sun')) +
          ellipse(0, 0, 225, 5, u('light')) +
          ellipse(0, 0, 36, 14, u('light')) +
          ellipse(0, 0, 9, 3, '#fff6cd')
      );
    function traces(r, b, n, bright) {
      return repeat(4, (side) =>
        group(
          repeat(n, (i) => {
            const x = ((i - n / 2 + 0.5) * 1.9 * r) / n,
              dx = x * 0.62,
              y = r + 18 + (i % 6) * 3.5;
            const c = i % 8 === variant % 8 ? (bright ? C : W) : i % 4 === 1 ? '#619f93' : '#24736e';
            const end = b - (i % 3) * 12;
            return (
              line(
                'M' + x + ' ' + (r - 5) + 'V' + y + 'l' + dx + ' ' + Math.abs(dx) + 'V' + end,
                c,
                i % 8 === variant % 8 ? 3 : 1.45
              ) + dot(x + dx, end, 4, c)
            );
          }),
          'transform="rotate(' + side * 90 + ')"'
        )
      );
    }
    const deckBase =
      ellipse(760, 1010, 1100, 520, u('sea')) +
      iso(
        706,
        920,
        1.75,
        box(-920, -900, 1840, 1800, u('mesh')) +
          traces(204, 760, 48, true) +
          box(-282, -282, 564, 564, D, G, 2),
        36,
        0.324
      );
    function plate(y, r, h, face, lights = false, inside = '', a = 36, sl = 0.445, cx = 678) {
      const rad = (a * Math.PI) / 180,
        dx = Math.cos(rad) * r,
        dy = Math.sin(rad) * r;
      const points = [
        [-dx - dy, (dx - dy) * sl],
        [dx - dy, (dx + dy) * sl],
        [dx + dy, (dy - dx) * sl],
      ];
      const walls = repeat(2, (j) => {
        const [x, z] = points[j],
          [x2, z2] = points[j + 1];
        const d = 'M' + x + ' ' + z + 'L' + x2 + ' ' + z2;
        return (
          path(d + 'v' + h + 'L' + x + ' ' + (z + h) + 'Z', '#163636', 1, j ? u('side') : u('metal')) +
          repeat(Math.max(1, Math.floor(h / 6)), (k) =>
            line(
              d,
              k === 0 && lights ? u('gold') : '#030e10',
              k === 0 && lights ? 3 : 1.6,
              'transform="translate(0 ' + (k * 6 + 4) + ')"'
            )
          ) +
          line(d, lights ? u('amber') : u('edge'), 2.4)
        );
      });
      return (
        group(walls, 'transform="translate(' + cx + ' ' + y + ')"') +
        iso(cx, y, 1, box(-r, -r, r * 2, r * 2, face, lights ? u('gold') : u('edge'), 3) + inside, a, sl)
      );
    }
    function die(y, r, illum, more = false) {
      const inner =
        box(-r + 9, -r + 9, 2 * r - 18, 2 * r - 18, u('dies'), A) +
        box(-r + 21, -r + 21, 2 * r - 42, 2 * r - 42, 'none', u('edge'), 2) +
        repeat(4, (j) =>
          group(
            box(
              -r + 32,
              -r + 32,
              r - 48,
              r - 65,
              illum && j === 0 ? '#7b3817' : '#0b3435',
              illum ? u('gold') : u('metal'),
              3
            ) +
              repeat(11, (v) =>
                box(
                  -r + 40 + (v * (r - 60)) / 11,
                  -r + 40,
                  (r - 60) / 11 - 3,
                  r - 80,
                  illum && j === 0 ? u('gold') : u('hatch')
                )
              ),
            'transform="rotate(' + j * 90 + ')"'
          )
        ) +
        box(-38, -38, 76, 76, '#051f21', u('gold'), 3) +
        box(-32, -32, 64, 64, u('vias'));
      return plate(y, r, more ? 50 : 29, u('glass'), illum, inner);
    }
    function packageArt() {
      const low =
        plate(
          782,
          348,
          54,
          u('glass'),
          false,
          box(-339, -339, 678, 678, u('pads'), G) + box(-242, -242, 484, 484, u('side'), u('metal'), 4)
        ) + glow(755, 1000, 0.55);
      const pcb =
        plate(
          576,
          332,
          26,
          D,
          true,
          box(-317, -317, 634, 634, u('mesh'), G, 3) +
            traces(150, 300, 34, true) +
            box(-146, -146, 292, 292, u('vias'), C, 3)
        ) + glow(752, 782, 1.1);
      const base = plate(
        415,
        254,
        18,
        u('glass'),
        false,
        box(-244, -244, 488, 488, u('hatch'), G) +
          box(-207, -207, 414, 414, u('side'), W, 3) +
          box(-198, -198, 396, 396, u('pads'), A, 3)
      );
      const top = die(226, 213, true, true) + glow(727, 363, 1.6) + glow(387, 250, 0.5);
      return (
        fx('layer', low, 0) +
        fx('layer', pcb, 1) +
        fx('layer', base, 2) +
        fx('layer', top, 3) +
        fx('flare', glow(930, 285, 0.65), 4)
      );
    }
    function wafer() {
      const rim = repeat(8, (i) =>
        ellipse(697, 662 + i * 4, 516, 274, u('side'), i === 3 ? C : u('metal'), 2.7)
      );
      const surface =
        ellipse(697, 660, 515, 272, u('glass'), u('gold'), 3.2) +
        group(
          group(
            group(
              box(-540, -540, 1080, 1080, u('dies')) +
                repeat(24, (i) => {
                  const x = (((i * 5) % 13) - 6) * 68,
                    y = (((i * 9) % 11) - 5) * 68;
                  return (
                    box(
                      x + 1,
                      y + 1,
                      65,
                      65,
                      i % 5 === 0 ? '#c55b22' : '#315857',
                      i % 5 === 0 ? C : A,
                      2,
                      'opacity=".9"'
                    ) + box(x, y, 68, 68, u('dies'))
                  );
                }) +
                box(-68, 68, 68, 68, u('gold'), W, 3) +
                box(-68, 68, 68, 68, u('silicon')),
              'transform="rotate(' + (variant * 7 + 18) + ')"'
            ),
            'clip-path="' + u('disc') + '"'
          ),
          'transform="translate(697 660) scale(1 .528)"'
        ) +
        ellipse(697, 660, 503, 266, 'none', A, 1.5);
      const optic =
        ellipse(690, 101, 279, 92, u('metal'), u('edge'), 4) +
        box(411, -5, 558, 110, u('metal')) +
        ellipse(690, 106, 279, 90, u('side'), u('gold'), 6) +
        ellipse(690, 106, 220, 72, '#40180b', C, 6) +
        ellipse(690, 106, 195, 60, u('sun'), W, 2) +
        ellipse(690, 124, 70, 27, u('light')) +
        glow(690, 127, 1.6);
      const beam =
        path('M662 124L532 701Q671 767 816 692L724 124Z', 'none', 1, u('sun'), 'opacity=".64"') +
        line('M690 126L676 710', W, 2) +
        glow(676, 710, 1.85) +
        ellipse(676, 711, 118, 43, 'none', C, 2);
      return (
        fx('settle', rim + surface, 0) +
        fx('lens', optic, 1) +
        fx('beam', beam, 3) +
        fx('sweep', glow(598, 717, 1.3), 4)
      );
    }
    function probe() {
      let feet = plate(
        755,
        396,
        54,
        u('glass'),
        true,
        box(-368, -368, 736, 736, u('silicon')) + box(-232, -232, 464, 464, u('side'), C, 3)
      );
      let pins = '',
        points = '';
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 5; i++) {
          const x = 368 + i * 123 + j * 34,
            y = 608 + j * 88 - i * 13;
          points +=
            ellipse(x, y, 47, 21, u('gold'), C, 1) +
            ellipse(x, y, 36, 15, '#532712', W, 1) +
            ellipse(x, y, 28, 11, u('amber'));
          pins += tr(
            x,
            y - 44,
            1,
            path(
              'M-21 -1050H21V-195L49 -132V-70L7 -8L0 0L-8 -9L16 -78V-109L-21 -170Z',
              u('edge'),
              1,
              u('metal')
            ) +
              path('M16 -78H49V-70L7 -8L0 0L-8 -9Z', C, 1, u('gold')) +
              line('M-14 -600V-182L26 -109V-79', A, 2)
          );
        }
      return (
        fx('settle', feet + points) +
        fx('probe', pins, 1) +
        fx('beam', glow(682, 754, 1.4) + glow(893, 585, 0.7), 3)
      );
    }
    function tower() {
      const base = plate(
        823,
        335,
        44,
        u('glass'),
        true,
        box(-319, -319, 638, 638, u('mesh')) + traces(120, 304, 28, true)
      );
      const stack = repeat(8, (i) =>
        fx(
          'slice',
          plate(
            729 - i * 69,
            242,
            36,
            u('glass'),
            i === 7 || i === 3,
            box(-230, -230, 460, 460, i === 7 ? u('silicon') : u('mesh'), A) +
              box(-182, -182, 364, 364, 'none', u('gold'), 3)
          ) + (i === 3 ? glow(724, 700, 0.95) : ''),
          i
        )
      );
      return fx('settle', base) + stack + fx('flare', glow(732, 396, 1.4), 9);
    }
    function network() {
      const p = plate(
        644,
        452,
        40,
        u('side'),
        false,
        box(-436, -436, 872, 872, u('mesh')) + traces(190, 417, 40, true)
      );
      const signals = repeat(4, (i) =>
        fx(
          'signal',
          iso(
            678,
            644,
            1,
            group(
              repeat(6, (j) =>
                line('M' + (j * 63 - 170) + ' -436v77l34 34v112', j % 2 === 0 ? W : C, j % 2 === 0 ? 3 : 5)
              ),
              'transform="rotate(' + 90 * i + ')"'
            )
          ),
          i
        )
      );
      return (
        fx('settle', p) +
        signals +
        fx('lens', die(485, 252, true, true) + glow(739, 644, 1.2), 3) +
        fx('flare', glow(589, 335, 0.8), 6)
      );
    }
    function hall() {
      const van = [745, 452];
      let room = box(0, 0, 1300, 1080, '#092326') + ellipse(...van, 560, 420, u('air'));
      const poly = (x1, y1, x2, y2, col) =>
        path('M745 452L' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + 'Z', 'none', 1, col);
      room += poly(0, -5, 1400, -5, u('glass')) + poly(-80, 1085, 1440, 1085, u('metal'));
      room +=
        repeat(25, (i) => line('M745 452L' + (i * 94 - 372) + ' 1080', D, 2)) +
        repeat(24, (i) => line('M745 452L' + (i * 92 - 300) + ' 0', '#0b2829', 2));
      let rows = '';
      for (let j = 0; j < 12; j++) {
        const s = 0.085 * Math.pow(1.3, j);
        const rack = repeat(2, (i) =>
          group(
            path('M260 -201L374 -267V310L260 216Z', G, 2, u('side')) +
              path('M268 -179L349 -219V16L268 11Z', A, 1, u('glass')) +
              path('M268 31L356 37V175L268 140Z', D, 2, '#113535') +
              line('M264 -193L356 -244', A, 4) +
              line('M260 209L365 287', C, 5) +
              line('M273 -147L321 -168', j % 3 === 0 ? C : A, 7) +
              line('M267 -4L348 -6', D, 12) +
              line('M299 1L323 -2', C, 4) +
              repeat(6, (r) => line('M279 ' + (62 + 9 * r) + 'l60 13', '#467f76', 2)),
            'transform="scale(' + (i === 0 ? 1 : -1) + ' 1)"'
          )
        );
        rows += tr(
          ...van,
          s,
          rack +
            line('M-292 -232H292', D, 12) +
            line('M-240 -220H-53M53 -220H240', W, 7) +
            line('M-290 230H290', D, 3) +
            line('M-260 218H-94M94 218H260', '#8caa92', 4)
        );
      }
      const rail =
        repeat(2, (i) => line('M745 452L' + (i ? 1050 : 441) + ' 1080', '#ffab54', 3)) +
        ellipse(745, 480, 159, 90, u('air'));
      return (
        fx('push', room + rows + rail) +
        fx(
          'shuttle',
          tr(
            743,
            748,
            1,
            ellipse(0, 56, 192, 42, u('fade')) +
              box(-106, -35, 212, 80, u('side'), G) +
              path('M-106 -35L-76 -82H76L106 -35Z', G, 2, u('metal')) +
              box(-103, -28, 206, 12, u('amber')) +
              glow(6, -23, 0.72)
          ),
          1
        )
      );
    }
    function site() {
      const floor = iso(
        645,
        835,
        1,
        box(-427, -427, 854, 854, u('mesh'), G, 3) +
          box(-405, -405, 810, 810, 'none', A, 1) +
          box(-384, -384, 768, 768, 'none', C, 2),
        31,
        0.35
      );
      function building(x, y, width, depth, h, lit) {
        const cols = Math.floor(width / 32),
          side = Math.floor(depth / 24);
        const hwall = path(
          'M0 0L' + width + ' ' + -0.246 * width + 'v-' + h + 'L0 -' + h + 'Z',
          G,
          2,
          u('glass')
        );
        const swall = path(
          'M0 0L-' + depth + ' ' + -0.42 * depth + 'v-' + h + 'L0 -' + h + 'Z',
          G,
          2,
          u('side')
        );
        const roof = path(
          'M0 -' +
            h +
            'l' +
            width +
            ' ' +
            -0.246 * width +
            ' -' +
            depth +
            ' ' +
            -0.42 * depth +
            ' -' +
            width +
            ' ' +
            0.246 * width +
            'Z',
          A,
          2,
          u('metal')
        );
        const windows = repeat(Math.floor(h / 40), (k) => {
          const dy = -h + 12 + k * 39;
          return (
            group(
              repeat(cols - 1, (j) =>
                box(
                  j * 32 + 12,
                  dy,
                  25,
                  17,
                  (j + k) % 6 === 0 && lit ? u('amber') : j % 4 === 0 ? '#6ca199' : '#1b4142',
                  '#052526',
                  1
                )
              ),
              'transform="skewY(-13.82)"'
            ) +
            group(
              repeat(side - 1, (j) =>
                box(-j * 24 - 29, dy, 18, 15, (j + k) % 8 === 0 && lit ? C : '#185055', '#06292a', 1)
              ),
              'transform="skewY(22.78)"'
            )
          );
        });
        return tr(
          x,
          y,
          1,
          hwall +
            swall +
            roof +
            windows +
            line(
              'M-' + depth + ' ' + (-0.42 * depth - h) + 'L0 -' + h + 'l' + width + ' ' + -width * 0.246,
              C,
              3
            ) +
            line('M0 0V-' + h, A, 2)
        );
      }
      const buildings =
        fx('slice', building(682, 640, 368, 254, 211, true), 0) +
        fx('slice', building(491, 744, 375, 217, 277, false), 1) +
        fx('slice', building(684, 882, 404, 149, 135, true), 2);
      const crane = (x, y, s) =>
        tr(
          x,
          y,
          s,
          path('M-16 0V-414H16V0Z', C, 2, D) +
            repeat(13, (j) => line('M-16 ' + -j * 32 + 'l32 -32h-32l32 32', C, 1.5)) +
            path('M-86 -417H316L285 -442H-86Z', C, 2, D) +
            repeat(12, (j) => line('M' + (j * 30 - 84) + ' -440l15 21 15 -21', W, 1.4)) +
            line('M-80 -442L0 -513L266 -442M0 -513V-442', A, 2) +
            box(-21, -450, 42, 36, u('metal'), W) +
            box(-84, -418, 48, 32, u('metal'), A) +
            fx('cable', line('M231 -412v192h14v-192', A, 2) + box(217, -218, 42, 20, u('amber')), 1) +
            glow(0, -512, 0.33)
        );
      return (
        fx('settle', floor) +
        fx('lens', crane(684, 556, 0.9)) +
        buildings +
        crane(352, 801, 1.12) +
        fx('flare', glow(696, 746, 1.2), 1)
      );
    }
    const art = (
      { site, package: packageArt, wafer, probe, stack: tower, network, hall }[type] || packageArt
    )();
    return (
      '<svg class="scene scene-' +
      type +
      '" viewBox="0 0 1320 1080" aria-hidden="true">' +
      defs +
      ellipse(730, 430, 728, 700, u('sea')) +
      group(deckBase, 'opacity=".46"') +
      art +
      '</svg>'
    );
  }
  function sectionArt(p) {
    const seq = [
      'wafer',
      'probe',
      'stack',
      'network',
      'hall',
      'probe',
      'site',
      'stack',
      'network',
      'wafer',
      'probe',
      'network',
      'wafer',
      'hall',
      'network',
      'stack',
    ];
    return scene(seq[(Number(p.slots.no) - 1) % seq.length] || 'package', 's' + p.pageNo, p.pageNo);
  }

  function figureText(k, text, x, y, anchor = 'middle', cls = '') {
    return (
      '<text class="' +
      cls +
      '" data-slot="' +
      k +
      '" x="' +
      x +
      '" y="' +
      y +
      '" text-anchor="' +
      anchor +
      '">' +
      enc(text) +
      '</text>'
    );
  }
  function fieldNumber(s) {
    const raw = String(s).replaceAll(',', '').replaceAll('−', '-').trim();
    const a = raw.match(/^[≥≤<>≈]?([+-]?(?:\d+(?:\.\d+)?|\.\d+))(?:%|×|\+|%\+|\s*起)?$/);
    return a ? Number(a[1]) : NaN;
  }

  // The first two to four time columns must be comparable. Changes and status
  // fields remain in the table and are never plotted as extra reporting periods.
  function plotEnd(cols) {
    const edge = cols
      .slice(1)
      .findIndex((t) => /^(?:yoy|mom|qoq|同比|环比|差额|变化|状态|增幅|扣材料)/i.test(t));
    return Math.min(cols.length, 5, edge < 0 ? 5 : edge + 1);
  }
  function sameUnit(values) {
    const units = values.map((v) =>
      v.includes('%') ? '%' : v.includes('×') ? '×' : v.trim().endsWith('起') ? '起' : ''
    );
    return new Set(units).size === 1;
  }
  function chartData(s) {
    const end = plotEnd(s.columns);
    if (end < 3) return null;
    const source = s.rows
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => {
        const raw = r.slice(1, end);
        return sameUnit(raw) && raw.every((v) => Number.isFinite(fieldNumber(v)) && fieldNumber(v) >= 0);
      });
    if (!source.length) return null;
    const choose =
      source.find(({ i }) => i + 1 === s.focusRow) ||
      source.find(({ r }) => /产品覆盖率|自动化覆盖|继任覆盖率|^匹配率|缺口占需求|IC 总成本/.test(r[0])) ||
      source[0];
    const cols = s.columns.slice(1, end),
      raw = choose.r.slice(1, end),
      v = raw.map(fieldNumber),
      display = cols.map((t) => t.replace(' 实际', '').replace(' 目标', '目标').replace('FY26 MBO', 'MBO'));
    const key = choose.r[0],
      line = s.graph ? s.graph === '折线' : /匹配率|继任覆盖率|缺口/.test(key);
    return { key, cols, raw, v, display, line };
  }
  function trend(data, uid, film = false) {
    const { key, cols, raw, v, display, line } = data;
    const peak = Math.max(0, ...v),
      n = v.length;
    const base = 456,
      left = 94,
      step = 490 / (n - 1),
      W = 660,
      H = 556;
    const v100 = raw.every((e) => /%/.test(e)) && peak <= 100 && peak > 50;
    const top = v100 ? 100 : peak || 1;
    const y = v.map((x) => base - ((film ? 297 : 333) * x) / top),
      x = v.map((_, j) => left + j * step);
    const id = 'bar' + uid;
    let body =
      '<defs><linearGradient id="' +
      id +
      'A" x1="0" y1="0" x2=".32" y2="1"><stop stop-color="#267f77"/><stop offset="1" stop-color="#073b3c"/></linearGradient><linearGradient id="' +
      id +
      'B" x1="0" y1="0" x2=".32" y2="1"><stop stop-color="#f2934c"/><stop offset="1" stop-color="#a23708"/></linearGradient><linearGradient id="' +
      id +
      'C" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#1a7d73" stop-opacity=".32"/><stop offset="1" stop-color="#1a7d73" stop-opacity="0"/></linearGradient></defs>';
    body += figureText('chart.metric', key, 16, film ? 50 : 36, 'start', 'metric-name');
    body += repeat(
      4,
      (i) =>
        '<path d="M16 ' +
        (base - 96 * i) +
        'h628" class="graph-grid" stroke-width="' +
        (i ? 1 : 2) +
        '" ' +
        (i ? 'stroke-dasharray="4 8"' : '') +
        '/>'
    );
    if (line) {
      for (let i = 1; i < n; i++) {
        const q = 'M' + x[i - 1] + ' ' + y[i - 1] + 'L' + x[i] + ' ' + y[i];
        body +=
          '<path d="' +
          q +
          'V' +
          base +
          'H' +
          x[i - 1] +
          'Z" fill="url(#' +
          id +
          'C)" data-fx="area" data-order="' +
          i +
          '"/><path d="' +
          q +
          '" data-stroke data-fx="draw" data-order="' +
          (i - 1) +
          '" stroke="currentColor" stroke-width="6" fill="none" class="' +
          (/目标|MBO|计划|预测|预算/.test(cols[i]) ? 'future-line' : 'actual-line') +
          '" ' +
          (/目标|MBO|计划|预测|预算/.test(cols[i]) ? 'stroke-dasharray="14 9"' : '') +
          '/>';
      }
    }
    for (let j = 0; j < n; j++) {
      const a = x[j],
        b = y[j],
        height = base - b,
        plan = /目标|MBO|计划|预测|预算/.test(cols[j]),
        hl = !plan && (cols[j].includes('FY26') || j === n - 2);
      if (!line && height) {
        const front = plan ? 'none' : 'url(#' + id + (hl ? 'B' : 'A') + ')';
        body +=
          '<g data-fx="bar" data-order="' +
          j +
          '"><path d="M' +
          (a - 42) +
          ' ' +
          base +
          'v-' +
          height +
          'h72v' +
          height +
          'Z" fill="' +
          front +
          '" stroke="currentColor" stroke-width="' +
          (plan ? 2 : 0) +
          '" ' +
          (plan ? 'stroke-dasharray="6 5"' : '') +
          '/>' +
          '<path d="M' +
          (a + 30) +
          ' ' +
          base +
          'l12 -8v-' +
          height +
          'l-12 8Z" fill="' +
          (plan ? '#a0beb5' : hl ? '#943206' : '#063335') +
          '"/><path d="M' +
          (a - 42) +
          ' ' +
          b +
          'l12 -8h72l-12 8Z" fill="' +
          (plan ? '#a0beb5' : hl ? '#ffb57b' : '#68c5b5') +
          '"/></g>';
      }
      body +=
        '<g data-fx="point" data-order="' +
        j +
        '">' +
        (line
          ? '<circle cx="' +
            a +
            '" cy="' +
            b +
            '" r="11" stroke="currentColor" stroke-width="4" class="' +
            (plan ? 'future-line' : 'actual-line') +
            '" fill="var(--paper)"/>'
          : '') +
        figureText(
          'chart.values[' + j + ']',
          raw[j],
          a,
          b - 32,
          'middle',
          hl ? 'highlight-number' : 'chart-number'
        ) +
        '</g>' +
        figureText('chart.period[' + j + ']', display[j], a, 506, 'middle');
    }
    return (
      '<svg class="trend" role="img" aria-label="' +
      enc(key + '，' + cols.map((c, i) => c + ' ' + raw[i]).join('，')) +
      '" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '">' +
      body +
      '</svg>'
    );
  }
  function compareExhibit(p) {
    const s = p.slots,
      d = chartData(s);
    return (
      '<div class="years"><div class="year-main ' +
      (d ? 'graphical' : '') +
      '">' +
      (d ? trend(d, p.pageNo) : '') +
      '<div class="year-values">' +
      matrix(s, s.rows, 'rows', 0, true) +
      '</div></div>' +
      slot('verdict_strip', s.verdict_strip, 'verdict-strip', 'div', 'data-fx="up"') +
      '</div>'
    );
  }
  function dial(s) {
    const a = s.hero.value.match(/^[−-]?(\d+(?:\.\d+)?)%$/);
    if (!a || +a[1] > 100) return '';
    const ratio = +a[1] / 100,
      r = 282,
      pt = (t) => [
        320 + r * Math.cos(Math.PI * (0.75 + t * 1.5)),
        336 + r * Math.sin(Math.PI * (0.75 + t * 1.5)),
      ];
    const d = (t) =>
      'M' + pt(0).join(' ') + 'A' + r + ' ' + r + ' 0 ' + (+t > 0.5 ? 1 : 0) + ' 1 ' + pt(t).join(' ');
    let pieces = '';
    for (let i = 0; i < 10; i++) {
      const a = i / 10,
        b = Math.min(ratio, (i + 1) / 10);
      if (a >= b) break;
      pieces +=
        '<path data-fx="arc" data-order="' +
        i +
        '" d="M' +
        pt(a).join(' ') +
        'A282 282 0 0 1 ' +
        pt(b).join(' ') +
        '" stroke="var(--hot)" stroke-width="12" fill="none"/>';
    }
    const center = pt(ratio);
    return (
      '<svg class="dial" aria-hidden="true" viewBox="0 0 640 620"><path d="' +
      d(1) +
      '" stroke="#236260" fill="none" stroke-width="12"/>' +
      repeat(
        101,
        (j) =>
          '<path transform="rotate(' +
          (j * 2.7 - 135) +
          ' 320 336)" d="M320 33V' +
          (j % 10 === 0 ? 14 : 25) +
          '" stroke="' +
          (j % 10 === 0 ? '#b5d5ce' : '#4b8380') +
          '" stroke-width="2"/>'
      ) +
      pieces +
      '<circle cx="' +
      center[0] +
      '" cy="' +
      center[1] +
      '" r="12" fill="#fff4d9" stroke="#e77e35" stroke-width="4" data-fx="beacon"/></svg>'
    );
  }
  function composition(s) {
    const list = s.satellites.filter((a) => /^[\d,]+ MGB$/.test(a.value)),
      amount = Number(s.hero.value.replace(/,| MGB/g, ''));
    if (
      list.length !== 2 ||
      !amount ||
      list.reduce((acc, a) => acc + Number(a.value.replace(/,| MGB/g, '')), 0) !== amount
    )
      return '';
    const left = (Number(list[0].value.replace(/,| MGB/g, '')) / amount) * 768;
    return (
      '<svg class="mix" viewBox="0 0 784 134" role="img" aria-label="产出构成"><rect x="8" y="32" width="768" height="28" fill="#255852"/><rect data-fx="extend" width="' +
      left +
      '" height="28" x="8" y="32" fill="#77ccbb"/><rect data-fx="extend" data-order="1" width="' +
      (764 - left) +
      '" height="28" x="' +
      (left + 12) +
      '" y="32" fill="var(--hot)"/>' +
      figureText('actual.ft', list[0].label + '　' + list[0].value, 8, 108, 'start') +
      figureText('actual.dimm', list[1].label + '　' + list[1].value, 776, 108, 'end') +
      '</svg>'
    );
  }
  function plant(key, process) {
    const c = '#154f4e',
      d = '#082d30',
      a = '#b44919',
      w = '#f5faf5',
      g = '#9cbdb4',
      l = '#cee2db';
    const path = (x, y, z0, z1, fill) =>
      '<path d="M' +
      x +
      ' ' +
      y +
      'l' +
      z0 +
      ' ' +
      z0 * 0.44 +
      ' ' +
      z1 +
      ' ' +
      -z1 * 0.44 +
      ' ' +
      -z0 +
      ' ' +
      -z0 * 0.44 +
      'Z" fill="' +
      fill +
      '" stroke="' +
      c +
      '" stroke-width="1.3"/>';
    function block(x, y, b, h, ht, top, front, side) {
      return (
        '<path d="M' +
        x +
        ' ' +
        y +
        'l' +
        b +
        ' ' +
        b * 0.44 +
        'v-' +
        ht +
        'l-' +
        b +
        ' ' +
        -b * 0.44 +
        'Z" fill="' +
        front +
        '" stroke="' +
        c +
        '"/><path d="M' +
        (x + b) +
        ' ' +
        (y + b * 0.44) +
        'l' +
        h +
        ' ' +
        -h * 0.44 +
        'v-' +
        ht +
        'l-' +
        h +
        ' ' +
        h * 0.44 +
        'Z" fill="' +
        side +
        '" stroke="' +
        c +
        '"/>' +
        path(x, y - ht, b, h, top)
      );
    }
    function rack(x, y, i) {
      let chip = block(x, y, 38, 61, 70, w, g, c) + block(x + 6, y - 71, 24, 45, 6, l, g, c);
      chip +=
        '<path d="M' +
        (x + 5) +
        ' ' +
        (y - 59) +
        'l28 12v25l-28 -12Z" fill="' +
        d +
        '"/><path d="M' +
        (x + 10) +
        ' ' +
        (y - 52) +
        'l17 7" stroke="' +
        (i % 3 ? '#6de5c7' : '#ffa255') +
        '" stroke-width="4"/>';
      return chip;
    }
    let art =
      '<svg viewBox="0 0 1400 600" class="plant" role="img" aria-label="' +
      (process ? '三段自动化流程示意图' : '测试大厅机台阵列示意图') +
      '">';
    art +=
      path(34, 286, 690, 642, '#dfeee8') +
      repeat(
        24,
        (j) =>
          '<path d="M' +
          (34 + j * 28) +
          ' ' +
          (286 + j * 28 * 0.44) +
          'l642 -282" fill="none" stroke="#a6c9bf" stroke-width="1"/>'
      ) +
      repeat(
        23,
        (j) =>
          '<path d="M' +
          (34 + j * 28) +
          ' ' +
          (286 - j * 28 * 0.44) +
          'l690 303" stroke="#a6c9bf" stroke-width="1"/>'
      );
    const row = (x, y, i, n) => repeat(n, (j) => rack(x + 50 * j, y + 22 * j, i + j));
    for (let i = 0; i < 3; i++) {
      const x = 530 - i * 207,
        y = 106 + i * 91;
      art +=
        '<g data-fx="slice" data-order="' +
        i +
        '">' +
        row(x, y, i, process ? 5 : 6) +
        row(x + 330, y + 145, i + 1, process ? 5 : 6) +
        '</g>';
      art +=
        '<path d="M' +
        (x - 44) +
        ' ' +
        (y + 35) +
        'l628 276" stroke="' +
        d +
        '" stroke-width="14"/><path d="M' +
        (x - 44) +
        ' ' +
        (y + 35) +
        'l628 276" stroke="#fca464" stroke-width="3" stroke-dasharray="21 12"/>';
      art +=
        '<g data-fx="fork" data-order="' +
        i +
        '">' +
        block(x + 390, y + 232, 42, 25, 16, '#feab68', a, d) +
        '</g>';
      if (process)
        art += figureText(
          'station[' + i + ']',
          ['RDBI', 'ATE', 'DIMM'][i],
          x + 660,
          y + 290,
          'start',
          'station'
        );
    }
    art +=
      block(763, 132, 125, 67, 77, w, l, c) +
      repeat(3, (i) => '<path d="M764 ' + (73 + 20 * i) + 'l124 55" stroke="' + c + '" stroke-width="2"/>');
    if (process)
      art +=
        figureText('store', '立体库', 981, 96, 'start', 'station') +
        figureText('vehicle', 'AGV / AMR', 60, 483, 'start', 'station');
    return art + '</svg>';
  }

  // 多图版只按数量、比例与声明顺序排布。模型只写引用名和图注，不接触机器路径。
  // 将内部已持有的 PNG/JPEG/WebP 数据通过 options.images 显式传入，绝不自动找图。
  function evidence(s) {
    const figures = s.figures;
    return (
      '<div class="multi-figure amount-' +
      figures.length +
      '">' +
      figures
        .map((f, j) => {
          const a = f.ratio.slice(5, -1).split(':').map(Number);
          return (
            '<figure data-fx="up"><div class="evidence-well" data-image-ref="' +
            enc(f.ref) +
            '" style="--ar:' +
            a[0] / a[1] +
            '"><div class="skeleton" aria-hidden="true">' +
            slot('figures[' + j + '].ratio', f.ratio) +
            '</div></div>' +
            slot('figures[' + j + '].caption', f.caption, '', 'figcaption') +
            '</figure>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function bindImages(root, images = {}) {
    const bound = [],
      missing = [];
    for (const host of $$('[data-image-ref]', root)) {
      const k = host.dataset.imageRef,
        v = Object.hasOwn(images, k) ? images[k] : null;
      if (
        typeof v !== 'string' ||
        !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(v) ||
        v.length > 8000000
      ) {
        missing.push(k);
        continue;
      }
      const img = document.createElement('img');
      img.alt = host.nextElementSibling?.textContent || k;
      img.decoding = 'async';
      img.onload = () => {
        host.classList.add('bound');
      };
      img.onerror = () => {
        host.classList.remove('bound');
        img.remove();
      };
      $('img', host)?.remove();
      host.append(img);
      img.src = v;
      bound.push(k);
    }
    return { bound, missing };
  }
  // Single-image pages and multi-image panels share the same local binding mechanism.
  function mainImage(s) {
    const a = s.image.slice(5, -1).split(':').map(Number);
    return (
      '<div class="evidence-well single-photo" data-image-ref="' +
      enc(s.ref) +
      '" style="--ar:' +
      a[0] / a[1] +
      '"><div class="skeleton">' +
      slot('image', s.image) +
      '</div></div>'
    );
  }

  function emptyImage(v) {
    const [a, b] = v.slice(5, -1).split(':').map(Number);
    return `<div class="imgshell"><div class="imgblank" style="aspect-ratio:${a}/${b};--ar:${a / b}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0L100 100M100 0L0 100" stroke="currentColor" fill="none" vector-effect="non-scaling-stroke"/></svg>${slot('image', v, 'imgname')}</div></div>`;
  }
  function lineChart(s) {
    const max = Math.max(1, ...s.series.flatMap((a) => [a.start, a.end]));
    const Y = (v) => 454 - (364 * v) / max;
    function space(key) {
      const arr = s.series.map((a, i) => ({ i, y: Y(a[key]) })).sort((a, b) => a.y - b.y);
      for (let i = 1; i < arr.length; i++) arr[i].y = Math.max(arr[i].y, arr[i - 1].y + 54);
      arr[arr.length - 1].y = Math.min(468, arr.at(-1).y);
      for (let i = arr.length - 2; i >= 0; i--) arr[i].y = Math.min(arr[i].y, arr[i + 1].y - 54);
      return arr.sort((a, b) => a.i - b.i).map((b) => b.y);
    }
    const L = space('start'),
      R = space('end');
    const lines = s.series
      .map((a, i) => {
        const y = Y(a.start),
          z = Y(a.end),
          col = ['mainline', 'mutedline', 'accentline'][i];
        return `<g class="${col}"><path d="M190 ${L[i]}L221 ${y}M771 ${z}L812 ${R[i]}" stroke="currentColor" stroke-width="2" fill="none"/><path data-stroke data-fx="draw" data-order="${i}" d="M221 ${y}L771 ${z}" stroke="currentColor" stroke-width="5" stroke-dasharray="${i === 1 ? '12 7' : 'none'}" fill="none"/><circle data-fx="point" data-order="0" cx="221" cy="${y}" r="8" fill="currentColor"/><circle data-fx="point" data-order="4" cx="771" cy="${z}" r="8" fill="currentColor"/><text data-slot="series[${i}].start" x="175" y="${L[i] + 9}" text-anchor="end">${enc(a.label)}　${a.start}</text><text data-slot="series[${i}].end" x="829" y="${R[i] + 9}">${a.end}</text></g>`;
      })
      .join('');
    return `<svg class="slope" role="img" aria-label="${enc(s.series.map((a) => a.label + ' ' + a.start + ' 到 ' + a.end + ' ' + s.unit).join('，'))}" viewBox="0 0 992 558"><path d="M221 62V475M771 62V475" stroke="var(--rule)" stroke-width="2" fill="none"/>${lines}<text data-slot="unit" text-anchor="middle" x="221" y="530">改善前（${enc(s.unit)}）</text><text data-slot="unit" text-anchor="middle" x="771" y="530">改善后（${enc(s.unit)}）</text></svg>`;
  }

  function matrix(s, rows, sourceKey = 'rows', start = 0, comparison = false) {
    const n = s.columns.length,
      dense = rows.length > 11,
      yr = s.columns.findIndex((t) => t.includes('FY26') && !t.includes('MBO'));
    const isNum = s.columns.map(
      (label, j) =>
        j &&
        rows.filter((r) => /^(?:[<>≤≥≈+−-]?\s*\d|同左|—|W\d+|PKG@W)/.test(r[j])).length >= rows.length * 0.6
    );
    const cl = (j, v) =>
      [
        isNum[j] ? 'numeric' : '',
        j === yr ? 'focus-col' : '',
        ['关注', '缺口', '★', '风险'].includes(v) ? 'accent' : '',
        ['达标', '量产'].includes(v) ? 'emph' : '',
      ].join(' ');
    const th = s.columns
      .map((v, j) => slot('columns[' + j + ']', v, cl(j, v), 'th', 'scope="col"'))
      .join('');
    return (
      '<table class="matrix ' +
      (comparison ? 'compare' : dense ? 'dense' : rows.length <= 7 ? 'sparse' : 'medium') +
      ' c' +
      n +
      '"><thead><tr>' +
      th +
      '</tr></thead><tbody>' +
      rows
        .map(
          (r, i) =>
            '<tr ' +
            (!comparison ? 'data-fx="row"' : '') +
            '>' +
            r
              .map((v, j) =>
                slot(
                  sourceKey + '[' + (start + i) + '][' + j + ']',
                  v,
                  cl(j, v),
                  j ? 'td' : 'th',
                  (j ? '' : 'scope="row"') + (comparison ? ' data-col="' + j + '"' : '')
                )
              )
              .join('') +
            '</tr>'
        )
        .join('') +
      '</tbody></table>'
    );
  }
  function drawTable(p, part, i, total) {
    const s = p.slots,
      split = total > 1;
    return (
      '<div class="tablebox ' +
      (split ? 'has-split' : '') +
      '">' +
      (split
        ? '<div class="plates">' +
          slot('plate', part.label || '续表', 'strong') +
          slot('range', '第 ' + (part.offset + 1) + '–' + (part.offset + part.rows.length) + ' 行') +
          '<div class="plate-select">' +
          '<button data-move="-1" ' +
          (i === 0 ? 'disabled' : '') +
          '>上一盘</button>' +
          slot('plate', i + 1 + ' / ' + total) +
          '<button data-move="1" ' +
          (i === total - 1 ? 'disabled' : '') +
          '>下一盘</button></div></div>'
        : '') +
      matrix(s, part.rows, part.key, part.start) +
      (s.footnote || s.badge
        ? slot(s.badge ? 'badge' : 'footnote', s.badge || s.footnote, 'table-note', 'div')
        : '') +
      '</div>'
    );
  }
  function tiles(s) {
    const h = s.hero,
      m = s.satellites,
      cls = (m.length > 7 ? 'many' : 'few') + (dial(s) ? ' has-dial' : '');
    return (
      '<div class="kpi-layout ' +
      cls +
      '"><div class="main-kpi" data-fx="up">' +
      dial(s) +
      slot('hero.label', h.label, 'hero-label', 'div') +
      slot('hero.value', h.value, 'hero-value', 'div', 'data-count') +
      (h.sub ? slot('hero.sub', h.sub, 'hero-sub', 'div') : '') +
      (h.delta ? slot('hero.delta', h.delta, 'hero-sub', 'div') : '') +
      mark(h.verdict, 'hero.verdict') +
      composition(s) +
      '</div><div class="kpis">' +
      m
        .map((v, i) => {
          const k = 'satellites[' + i + '].';
          return (
            '<div class="krow" data-fx="row">' +
            slot(k + 'label', v.label) +
            slot(k + 'value', v.value, 'kval') +
            slot(k + (v.delta ? 'delta' : 'sub'), [v.delta, v.sub].filter(Boolean).join('　'), 'kextra') +
            mark(v.verdict, k + 'verdict') +
            '</div>'
          );
        })
        .join('') +
      '</div></div>'
    );
  }
  function timeList(s) {
    const m = s.milestones,
      mid = Math.ceil(m.length / 2);
    return (
      '<div class="timelines ' +
      (m.length < 10 ? 'airy' : '') +
      '">' +
      [m.slice(0, mid), m.slice(mid)]
        .map(
          (list, j) =>
            '<div class="timecol"><i class="spine" data-fx="spine"></i>' +
            list
              .map((item, i) => {
                const k = 'milestones[' + (j * mid + i) + '].';
                return (
                  '<div class="mile ' +
                  item.flag +
                  '" data-fx="up">' +
                  slot(k + 'when', item.when, 'when') +
                  '<div class="event">' +
                  slot(k + 't', item.t, 'strong') +
                  slot(k + 'd', item.d, 'desc') +
                  '</div>' +
                  slot(k + 'flag', label[item.flag], 'flag') +
                  '</div>'
                );
              })
              .join('') +
            '</div>'
        )
        .join('') +
      '</div>'
    );
  }
  function org(s) {
    const n = s.boxes.length,
      dx = 1728 / n;
    return (
      '<div class="organisation"><div class="root-team" data-fx="up">' +
      slot('root', s.root, 'strong') +
      slot('edge_note', s.edge_note) +
      '</div>' +
      `<svg data-fx="up" aria-hidden="true" viewBox="0 0 1728 160"><path d="M864 0V80 M${dx / 2} 80H${1728 - dx / 2}${repeat(n, (i) => ' M' + (i + 0.5) * dx + ' 80V156')}" fill="none" stroke="var(--deep)" stroke-width="3"/>${repeat(n, (i) => '<circle cx="' + (i + 0.5) * dx + '" cy="154" r="6" fill="var(--accent)"/>')}</svg>` +
      '<div class="teams">' +
      s.boxes
        .map(
          (b, i) =>
            '<div class="team" data-fx="up">' +
            slot('boxes[' + i + '].n', b.n, 'team-name') +
            slot('boxes[' + i + '].hc', b.hc + ' 人', 'team-count') +
            slot('boxes[' + i + '].p', b.p, 'team-work') +
            '</div>'
        )
        .join('') +
      '</div></div>'
    );
  }
  function outline(rows, key, heads) {
    if (!rows) return '';
    return (
      '<table class="outline ' +
      key +
      '"><thead><tr>' +
      heads.map((v, i) => slot(key + '.header[' + i + ']', v, '', 'th')).join('') +
      '</tr></thead><tbody>' +
      rows
        .map(
          (r, i) =>
            '<tr data-fx="row">' +
            r.map((v, j) => slot(key + '[' + i + '][' + j + ']', v, '', j ? 'td' : 'th')).join('') +
            '</tr>'
        )
        .join('') +
      '</tbody></table>'
    );
  }
  function rail(rows, k) {
    return rows
      ? '<div class="rail">' +
          rows
            .map(
              (r, i) =>
                '<div data-fx="up">' +
                slot(k + '[' + i + '][0]', r[0], 'rail-value') +
                slot(k + '[' + i + '][1]', r[1]) +
                '</div>'
            )
            .join('') +
          '</div>'
      : '';
  }
  function body(p, data, part, i, m) {
    const s = p.slots,
      n = p.pageNo;
    switch (p.layout) {
      case 'cover':
        return (
          scene('package', 'cover' + n, n) +
          '<div class="front">' +
          slot('kicker', s.kicker, 'kicker', 'div', 'data-fx="up"') +
          slot('title', p.title, '', 'h1', 'data-fx="up"') +
          slot('subtitle', s.subtitle.replace('——', '\n'), 'subtitle', 'div', 'data-fx="up"') +
          '</div><div class="imprint">' +
          slot('org', s.org, '', 'div') +
          slot('meta', s.meta.join('　　 '), 'meta', 'div') +
          '</div>'
        );
      case 'toc':
        return (
          '<div class="index-lead">' +
          slot('title', p.title, '', 'h1') +
          slot('count', data.length + ' 页', 'index-count', 'div') +
          '</div><div class="toc">' +
          s.sections
            .map(
              (a, j) =>
                '<button class="tocentry" data-go="' +
                a.to +
                '" data-fx="side">' +
                slot('sections[' + j + '].order', pad(j + 1), 'toc-no') +
                '<div>' +
                slot('sections[' + j + '].t', a.t, 'toc-title', 'div') +
                slot('sections[' + j + '].pages', a.pages, 'toc-topics', 'div') +
                '</div>' +
                slot('sections[' + j + '].to', P(a.to), 'toc-page') +
                '</button>'
            )
            .join('') +
          '</div>'
        );
      case 'section-divider':
        return (
          sectionArt(p) +
          '<div class="section-inner">' +
          slot('no', 'CHAPTER　' + s.no, 'kicker', 'div', 'data-fx="side"') +
          slot('title', p.title, '', 'h1', 'data-fx="up"') +
          slot('lead', s.lead, 'lead', 'p', 'data-fx="up"') +
          slot('stat', s.stat, 'stat', 'p', 'data-fx="up"') +
          outline(s.brief, 'brief', ['核对项', '本期记录', '差距或后续安排']) +
          '</div>'
        );
      case 'quad-page':
        return (
          '<div class="quads">' +
          s.quads
            .map((q, j) => {
              const k = 'quads[' + j + '].';
              return (
                '<section data-fx="up"><div class="qtitle">' +
                slot(k + 'name', q.name, 'strong', 'h2') +
                slot(k + 'kpi', q.kpi, 'qkpi') +
                '</div>' +
                slot(k + 'efforts', q.efforts, '', 'p') +
                slot(k + 'gap', q.gap, 'qgap', 'p') +
                '</section>'
              );
            })
            .join('') +
          '</div>'
        );
      case 'big-table':
      case 'split-plates':
        return drawTable(p, part, i, m);
      case 'year-compare':
        return compareExhibit(p);
      case 'kpi-hero':
      case 'kpi-page':
        return tiles(s);
      case 'hl-compare':
        return (
          '<div class="hl">' +
          ['highlights', 'lowlights']
            .map(
              (k, j) =>
                '<div class="hlcol">' +
                slot(
                  k,
                  (s.labels || (customPage(p) ? ['进展', '待改进'] : ['降本与保供', '成本压力']))[j],
                  'topic',
                  'h2'
                ) +
                s[k]
                  .map(
                    (item, b) =>
                      '<div data-fx="side">' +
                      slot(k + '[' + b + '].head', item.head, '', 'h3') +
                      slot(k + '[' + b + '].body', item.body, '', 'p') +
                      '</div>'
                  )
                  .join('') +
                '</div>'
            )
            .join('') +
          '</div>'
        );
      case 'timeline':
        return timeList(s);
      case 'image-hero':
        return (
          '<div class="view"><div class="view-figure" data-fx="up">' +
          (s.ref
            ? mainImage(s)
            : s.image === '[IMG 21:9]'
              ? '<div class="plant-space">' +
                plant(n, false) +
                slot('image', s.image + '　轴测示意', 'imgstamp') +
                '</div>'
              : emptyImage(s.image)) +
          slot('caption', s.caption, 'caption', 'div') +
          outline(
            s.bench,
            'bench',
            s.headings ||
              (customPage(p)
                ? ['指标', '第一期', '第二期', '第三期', '目标']
                : ['测试基地', 'FY24', 'FY25', 'FY26', 'FY27 目标'])
          ) +
          '</div><div class="view-stats">' +
          s.stats
            .map(
              (a, j) =>
                '<div data-fx="side">' +
                slot('stats[' + j + '].value', a.value, 'stat-num') +
                slot('stats[' + j + '].label', a.label, 'stat-label') +
                '</div>'
            )
            .join('') +
          '</div></div>'
        );
      case 'org-chart':
        return org(s);
      case 'flow-evolution':
        return (
          '<div class="flows">' +
          rail(s.audit, 'audit') +
          '<div class="stages">' +
          s.stages
            .map(
              (a, j) =>
                '<div class="step" data-fx="side">' +
                slot('stages[' + j + '].yr', a.yr, 'step-year', 'div') +
                '<div class="step-track" data-fx="extend"></div>' +
                slot('stages[' + j + '].t', a.t, '', 'h2') +
                slot('stages[' + j + '].d', a.d, '', 'p') +
                '</div>'
            )
            .join('') +
          '</div>' +
          slot('strip', s.strip, 'verdict-strip', 'div', 'data-fx="up"') +
          '</div>'
        );
      case 'chart-insight':
        return (
          '<div class="insight-layout"><div class="insight-figure">' +
          (s.series
            ? lineChart(s)
            : s.figures
              ? evidence(s)
              : s.chart === '[IMG 21:9]'
                ? '<div class="plant-space">' +
                  plant(n, true) +
                  slot('chart', s.chart + '　流程示意', 'imgstamp') +
                  '</div>'
                : emptyImage(s.chart)) +
          (s.caption ? slot('caption', s.caption, 'caption', 'p') : '') +
          '</div><div class="insight-text">' +
          slot('insight', s.insight, '', 'p', 'data-fx="up"') +
          slot('callout', s.callout, 'callout', 'div', 'data-fx="up"') +
          '</div></div>'
        );
      case 'quote-page':
        return (
          scene('hall', 'quote' + n, n) +
          '<div class="quotation">' +
          slot('title', p.title, 'kicker', 'div') +
          slot('quote', s.quote, '', 'blockquote', 'data-fx="up"') +
          slot('sub', s.sub, 'quote-detail', 'p', 'data-fx="up"') +
          (s.evidence
            ? rail(s.evidence, 'evidence')
            : slot('tags', s.tags.join('　　 '), 'tagline', 'p', 'data-fx="up"')) +
          '</div>'
        );
      case 'closing':
        return (
          scene('network', 'end' + n, 0) +
          '<div class="endtext">' +
          slot('title', p.title, '', 'h1', 'data-fx="up"') +
          (s.targets
            ? outline(
                s.targets,
                'targets',
                s.headings ||
                  (customPage(p)
                    ? ['工作项', '本期基线', '下期目标', '主要工作']
                    : ['工作项', 'FY26 基线', 'FY27 目标', '主要工作'])
              )
            : '<div class="outlook">' +
              s.lines.map((v, j) => slot('lines[' + j + ']', v, '', 'p', 'data-fx="side"')).join('') +
              '</div>') +
          slot('signoff', s.signoff, '', 'div') +
          '</div>'
        );
      case 'action-plan':
        return (
          '<div class="actionboard">' +
          slot('lead', s.lead, 'action-lead', 'h2', 'data-fx="up"') +
          '<div class="actionrows ' +
          (s.items[0].review ? 'owners' : '') +
          '">' +
          (s.items[0].review
            ? '<div class="actionrow aheader">' +
              ['事项', '执行动作', '验收依据', '牵头组 / 时点']
                .map((x, i) => slot('label[' + i + ']', x))
                .join('') +
              '</div>'
            : '') +
          s.items
            .map(
              (a, j) =>
                '<div class="actionrow" data-fx="side">' +
                slot('items[' + j + '].key', a.key, 'akey') +
                slot('items[' + j + '].action', a.action) +
                slot('items[' + j + '].check', a.check, 'acheck') +
                (a.review ? slot('items[' + j + '].review', a.review, 'areview') : '') +
                '</div>'
            )
            .join('') +
          '</div></div>'
        );
      case 'component-page':
        return (
          '<div class="composed">' +
          s.blocks
            .map(
              (b, j) =>
                '<div data-fx="up" class="component ' +
                { 引语: 'words', 数值: 'value', 说明: 'info' }[b.type] +
                '">' +
                slot('blocks[' + j + '].label', b.label) +
                slot('blocks[' + j + '].text', b.text) +
                '</div>'
            )
            .join('') +
          '</div>'
        );
      default:
        throw Error('原型未注册');
    }
  }
  function sheet(p, data, part, i, m) {
    const raw = ['cover', 'toc', 'section-divider', 'quote-page', 'closing'].includes(p.layout);
    const dark =
      ['cover', 'section-divider', 'closing', 'quote-page', 'kpi-page', 'kpi-hero'].includes(p.layout) ||
      (p.layout === 'chart-insight' && !!p.slots.series);
    return (
      '<article class="sheet ' +
      p.layout +
      (dark ? ' night' : '') +
      '" data-layout="' +
      p.layout +
      '" data-page="' +
      p.pageNo +
      '" data-plate="' +
      i +
      '">' +
      (raw ? '' : head(p)) +
      '<div class="content">' +
      body(p, data, part, i, m) +
      '</div>' +
      foot(p, data, i, m) +
      '</article>'
    );
  }
  const gloss = {
    labels: '对读主题',
    groups: '表格分组',
    graph: '图表',
    focusRow: '首选行',
    ref: '图号',
    headings: '表头',
    figures: '图位与图注',
    brief: '关键记录',
    audit: '核对数据',
    evidence: '年度复盘',
    targets: '基线与目标',
    bench: '基地历年对照',
    kicker: '主题',
    subtitle: '摘要',
    org: '部门',
    meta: '版本',
    sections: '目录',
    no: '章节',
    lead: '重点',
    stat: '结论',
    quads: '安全工作',
    rows: '数据',
    rows_a: 'NPI-Bumping',
    rows_b: 'NPI-Asy/FT',
    hero: '主指标',
    satellites: '分指标',
    verdict_strip: '解读',
    highlights: '进展',
    lowlights: '不足',
    milestones: '项目进度',
    image: '图位',
    caption: '说明',
    stats: '主要数据',
    root: '组织',
    boxes: '小组',
    edge_note: '管理范围',
    stages: '阶段',
    strip: '结果',
    chart: '图位',
    series: '改善前后',
    unit: '单位',
    insight: '分析',
    callout: '重点',
    badge: '分盘',
    footnote: '备注',
    quote: '引语',
    sub: '说明',
    tags: '主题',
    lines: '年度目标',
    signoff: '部门',
    items: '行动与验收',
    blocks: '说明',
  };
  function readable(p) {
    const s = p.slots;
    const line = (v) =>
      typeof v === 'object' && v !== null ? Object.values(v).map(line).join('　') : enc(v);
    return (
      '<article class="text-sheet" id="text-' +
      p.pageNo +
      '"><small>' +
      P(p.pageNo) +
      (customPage(p) ? '' : '　虚构资料　' + provenance(p.pageNo)) +
      '</small><h2>' +
      enc(p.title) +
      '</h2>' +
      Object.entries(s)
        .map(([key, v]) => {
          if (key === 'columns') return '';
          const localLabels = customPage(p)
            ? {
                quads: '工作项',
                rows_a: s.groups?.[0] || '第一组',
                rows_b: s.groups?.[1] || '第二组',
                bench: '多期对照',
              }
            : {};
          const tag = '<h3>' + enc(localLabels[key] || gloss[key] || key) + '</h3>';
          if (/^rows/.test(key) && Array.isArray(s.columns) && Array.isArray(v))
            return (
              tag +
              '<table><thead><tr>' +
              s.columns.map((t) => '<th>' + enc(t) + '</th>').join('') +
              '</tr></thead><tbody>' +
              v
                .map(
                  (row) =>
                    '<tr>' +
                    row
                      .map((t, j) => '<td data-label="' + enc(s.columns[j]) + '">' + enc(t) + '</td>')
                      .join('') +
                    '</tr>'
                )
                .join('') +
              '</tbody></table>'
            );
          if (key === 'series')
            return (
              tag +
              v
                .map(
                  (a) =>
                    '<p>' +
                    enc(a.label) +
                    '　' +
                    enc(a.start) +
                    ' → ' +
                    enc(a.end) +
                    ' ' +
                    enc(s.unit) +
                    '</p>'
                )
                .join('')
            );
          return (
            tag +
            (Array.isArray(v) ? v.map((e) => '<p>' + line(e) + '</p>').join('') : '<p>' + line(v) + '</p>')
          );
        })
        .join('') +
      '</article>'
    );
  }

  const contrastMemo = new Map();
  function lum(rgb) {
    const v = rgb
      .match(/[\d.]+/g)
      .slice(0, 3)
      .map((x) => {
        const c = Number(x) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
    return v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722;
  }
  function contrast(f, b) {
    const key = f + b;
    if (contrastMemo.has(key)) return contrastMemo.get(key);
    const a = lum(f),
      z = lum(b),
      r = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05);
    contrastMemo.set(key, r);
    return r;
  }
  function motionPlan(root) {
    const jobs = $$('[data-fx]', root).map((el, i) => ({
      el,
      fx: el.dataset.fx,
      step: el.hasAttribute('data-order')
        ? +el.dataset.order
        : el.dataset.fx === 'row'
          ? Math.floor(i / 3)
          : i,
    }));
    const columns = $$('[data-col]:not([data-col="0"])', root);
    const target = jobs.length + columns.length > MAXFX ? $$('thead th', root) : columns;
    for (const el of target) jobs.push({ el, fx: 'side', step: Number(el.dataset.col || el.cellIndex) });
    if ($('[data-count]', root)) jobs.push({ el: $('[data-count]', root), fx: 'count', step: 1 });
    return jobs;
  }
  function inspectSheet(root, pageNo) {
    const path = 'pages[' + (pageNo - 1) + ']',
      errors = [],
      types = new Set(),
      rects = [],
      base = root.getBoundingClientRect(),
      computed = getComputedStyle(root);
    const allowed = new Set(
      ['--S', '--M', '--L'].map((name) => parseFloat(computed.getPropertyValue(name)))
    );
    const push = (k, t, m, f) => errors.push(problem(k, t, m, f));
    let minRatio = Infinity,
      processed = 0;
    const backs = new WeakMap();
    function bg(e) {
      if (!e) return 'rgb(255,255,255)';
      if (backs.has(e)) return backs.get(e);
      const c = getComputedStyle(e).backgroundColor;
      const out = c === 'rgba(0, 0, 0, 0)' || c === 'transparent' ? bg(e.parentElement) : c;
      backs.set(e, out);
      return out;
    }
    for (const el of $$('[data-slot]', root)) {
      if (!el.textContent.trim()) continue;
      const key = el.dataset.slot,
        k = path + (key === 'title' ? '.' : '.slots.') + key;
      const cs = getComputedStyle(el),
        size = parseFloat(cs.fontSize),
        box = el.getBoundingClientRect(),
        svg = el instanceof SVGElement;
      if (!(box.width && box.height)) {
        push(k, '遮挡', '文本不可见', '检查原型和槽位');
        continue;
      }
      types.add(size);
      processed++;
      if (!allowed.has(size) || size < 24) push(k, '字阶', '字号未锁定或低于 24 px', '恢复原型默认字号');
      if (svg && el.ownerSVGElement) {
        const viewport = el.ownerSVGElement.getBoundingClientRect();
        if (
          box.left < viewport.left - 2 ||
          box.right > viewport.right + 2 ||
          box.top < viewport.top - 2 ||
          box.bottom > viewport.bottom + 2
        )
          push(k, '溢出', '数值或标签越出图表范围', '精简标签或单位，保留数据精度');
      }
      const ratio = contrast(svg ? cs.fill : cs.color, bg(el));
      minRatio = Math.min(minRatio, ratio);
      if (!(ratio >= 4.5))
        push(k, '对比度', '文字对比度为 ' + ratio.toFixed(2), '恢复当前底色对应的文字令牌');
      const r = document.createRange();
      r.selectNodeContents(el);
      const list = svg ? [box] : Array.from(r.getClientRects()).filter((b) => b.width > 0.5);
      if (!list.length) push(k, '遮挡', '页面中没有可见字形', '检查当前槽位');
      const left = Math.min(...list.map((b) => b.left)),
        right = Math.max(...list.map((b) => b.right)),
        bottom = Math.max(...list.map((b) => b.bottom));
      if (
        left < base.left + 12 ||
        right > base.right - 12 ||
        bottom > base.bottom - 10 ||
        list.some((b) => b.top < base.top + 8) ||
        (!svg && (left < box.left - 5 || right > box.right + 5)) ||
        (el.closest('.content') && bottom > base.top + 997) ||
        (el.closest('header') && right > base.right - 80)
      )
        push(k, '溢出', '超出可用版面', '缩短此项或分为两页，保留单位');
      const area = el.closest(
        '.kpi-layout,.quads,.flow-evolution,.hl,.timelines,.actionboard,.tablebox,.years,.tocentry,.team,.main-kpi,.section-inner,.front,.endtext,.insight-layout'
      );
      if (area && right > area.getBoundingClientRect().right + 5)
        push(k, '溢出', '越过内容区右缘', '缩短字段，或将长说明移到备注');
      for (const b of list) {
        const mid = (b.top + b.bottom) / 2;
        const hh = Math.min(size * 0.51, b.height * 0.5);
        rects.push({ k, l: b.left, r: b.right, t: mid - hh, b: mid + hh });
      }
    }
    rects.sort((a, b) => a.t - b.t);
    const active = [];
    for (const b of rects) {
      for (let i = active.length - 1; i >= 0; i--) {
        const a = active[i];
        if (a.b <= b.t + 1) {
          active.splice(i, 1);
          continue;
        }
        if (a.k !== b.k && a.r > b.l + 1 && b.r > a.l + 1)
          push(b.k, '遮挡', '文字与 ' + a.k + ' 重叠', '缩短相邻字段或改用下一页');
      }
      active.push(b);
    }
    for (const el of $$('table,.krow,.actionrow,.quads section', root)) {
      const b = el.getBoundingClientRect();
      if (b.right > base.right - 72 || b.bottom > base.top + 998)
        push(path + '.slots', '溢出', '表格或文本区超界', '拆分长列或减少当前页内容');
    }
    if (types.size > 3) push(path + '.layout', '字阶', '同时使用超过 3 种字号', '恢复字阶令牌');
    const jobs = motionPlan(root).length;
    if (jobs > MAXFX) push(path + '.layout', '性能', '动效并发超过 40', '减少同批动作');
    if (
      $(
        'canvas,video,audio,iframe,object,embed,script,foreignObject,filter,[onload],[onclick],[href],[src]',
        root
      )
    )
      push(path + '.slots', '禁用属性', '页面含外部或主动内容', '只允许内置组件');
    for (const el of $$('[style]', root))
      for (const name of el.style)
        if (!['--ar', 'aspect-ratio'].includes(name))
          push(path + '.slots', '禁用属性', '禁用样式 ' + name, '移除自定义样式');
    return { errors, levels: types.size, contrast: +minRatio.toFixed(2), jobs, processed };
  }
  function assess(data, probe = $('#probe')) {
    const report = [],
      ready = [],
      html = [];
    for (let ix = 0; ix < data.length; ix++) {
      const p = data[ix],
        n = ix + 1;
      let issues = [],
        platesHTML = [],
        isStatic = false;
      try {
        issues = validate(p, ix, data.length);
        if (!issues.length) {
          const parts = plates(p);
          platesHTML = parts.map((part, j) => sheet(p, data, part, j, parts.length));
        }
      } catch (e) {
        isStatic = true;
        issues.push(problem('pages[' + ix + ']', '降级', '无法生成版式', '请在自读模式查看内容，核对声明'));
      }
      const rec = {
        pageNo: n,
        issues,
        plates: platesHTML.length,
        minRatio: Infinity,
        maxFx: 0,
        levels: 0,
        slots: 0,
        isStatic,
      };
      for (const item of platesHTML) html.push(item);
      ready.push(platesHTML);
      report.push(rec);
    }
    probe.innerHTML = html.join('');
    for (const root of probe.children) {
      const rec = report[Number(root.dataset.page) - 1];
      try {
        const r = inspectSheet(root, rec.pageNo);
        rec.minRatio = Math.min(rec.minRatio, r.contrast);
        rec.maxFx = Math.max(rec.maxFx, r.jobs);
        rec.levels = Math.max(rec.levels, r.levels);
        rec.slots += r.processed;
        rec.issues.push(...r.errors);
      } catch (e) {
        rec.isStatic = true;
        rec.issues.push(
          problem(P(rec.pageNo), '降级', '无法完成渲染检查', '请在自读模式查看内容，核对声明')
        );
      }
    }
    probe.replaceChildren();
    return { report, ready };
  }

  // Playback is exclusive. Starting another instance cancels outstanding actions.
  // All movement uses transform and opacity. Chart geometry is fixed before playback.
  let version = 0,
    animations = [],
    resetFX = [],
    performanceMode = false;
  const lengths = new WeakMap(),
    reduced =
      typeof matchMedia === 'function'
        ? matchMedia('(prefers-reduced-motion: reduce)')
        : { matches: false };
  function stopFX() {
    version++;
    for (const x of animations) x.cancel();
    animations = [];
    for (const cb of resetFX) cb();
    resetFX = [];
  }
  function play(root, fast = false) {
    stopFX();
    if (
      !root ||
      fast ||
      reduced.matches ||
      performanceMode ||
      document.body.matches('.reading,.plain') ||
      !root.animate ||
      root.classList.contains('backup')
    )
      return;
    const stamp = version,
      plan = motionPlan(root);
    if (plan.length > MAXFX) return;
    const run = (el, from, to, duration, delay, easing = EASE) => {
      const a = el.animate([from, to], { duration, delay, easing, fill: 'backwards' });
      animations.push(a);
      return a;
    };
    for (const { el, fx, step } of plan) {
      const delay = BEAT * step;
      const transform = (
        from,
        to = 'none',
        duration = 960,
        wait = delay,
        origin = 'center',
        o = 0.18,
        easing = EASE
      ) => {
        if (el instanceof SVGElement) {
          el.style.transformBox = 'fill-box';
          el.style.transformOrigin = origin;
        } else el.style.transformOrigin = origin;
        resetFX.push(() => {
          el.style.removeProperty('transform-origin');
          el.style.removeProperty('transform-box');
        });
        run(el, { transform: from, opacity: o }, { transform: to, opacity: 1 }, duration, wait, easing);
      };
      if (fx === 'downbar') {
        transform('scaleY(.002)', 'scaleY(1)', 1060, 220 * step + 120, 'center top', 0.6);
        continue;
      }
      if (fx === 'reverse') {
        transform('scaleX(.002)', 'scaleX(1)', 1000, step * 180 + 120, 'right center');
        continue;
      }
      if (fx === 'bar') {
        transform('scaleY(.002)', 'scaleY(1)', 1060, 220 * step + 120, 'center bottom', 0.6);
        continue;
      }
      if (fx === 'extend') {
        transform('scaleX(0)', 'scaleX(1)', 1000, step * 180 + 120, 'left center');
        continue;
      }
      if (fx === 'spine') {
        transform('scaleY(0)', 'scaleY(1)', 1460, 0, 'center top', 1);
        continue;
      }
      if (fx === 'area') {
        transform('scaleY(.01)', 'scaleY(1)', 750, step * 320, 'center bottom', 0);
        continue;
      }
      if (fx === 'point' || fx === 'beacon') {
        transform(
          'translateY(12px) scale(.85)',
          'none',
          435,
          fx === 'beacon' ? 875 : step * 330 + 145,
          'center',
          0
        );
        continue;
      }
      if (fx === 'arc') {
        transform('scale(.98)', 'none', 210, step * 88 + 100, 'center', 0);
        continue;
      }
      if (fx === 'layer') {
        transform('translateY(' + (189 - step * 130) + 'px)', 'none', 1320, 110 * step, 'center', 0.05);
        continue;
      }
      if (fx === 'slice') {
        transform('translateY(-145px)', 'none', 980, step * 135, 'center', 0.04);
        continue;
      }
      if (fx === 'flare' || fx === 'sweep') {
        transform('translateX(-280px) scaleX(.1)', 'none', 1820, 340, 'center', 0);
        continue;
      }
      if (fx === 'beam') {
        transform('scaleY(.02)', 'scaleY(1)', 720, 720, 'center top', 0);
        continue;
      }
      if (fx === 'lens') {
        transform('translateY(-120px)', 'none', 1260, 80, 'center', 0.6);
        continue;
      }
      if (fx === 'probe') {
        transform('translateY(-220px)', 'none', 1710, 90, 'center', 0.8, 'cubic-bezier(.49,0,.16,1)');
        continue;
      }
      if (fx === 'cable') {
        transform('scaleY(.45)', 'scaleY(1)', 2850, step * 235, 'center top', 1);
        continue;
      }
      if (fx === 'fork') {
        transform(
          'translate(-360px,-158.4px)',
          'none',
          2900,
          step * 260,
          'center',
          0.2,
          'cubic-bezier(.38,.06,.33,1)'
        );
        continue;
      }
      if (fx === 'shuttle') {
        transform('translateY(-82px) scale(.35)', 'none', 3350, 150, 'center', 0.2);
        continue;
      }
      if (fx === 'push') {
        transform('scale(1.12)', 'scale(1)', 2850, 0, 'center', 0.65);
        continue;
      }
      if (fx === 'signal') {
        transform('scale(.8)', 'none', 1270, delay + 270, 'center', 0.01);
        continue;
      }
      if (fx === 'settle') {
        transform('translateY(42px) scale(.97)', 'none', 1140, 0, 'center', 0.1);
        continue;
      }
      if (fx === 'count') {
        const str = el.textContent,
          m = str.match(/^([+−-]?)([\d,]+(?:\.\d+)?)(.*)$/);
        if (!m) continue;
        const num = Number(m[2].replaceAll(',', '')),
          f = (m[2].split('.')[1] || '').length;
        if (!Number.isFinite(num) || num <= 0 || num > 1e8 || f > 6) continue;
        const v = Array.from(
          { length: 16 },
          (_, i) =>
            (i ? m[1] : '') +
            (num * (1 - (1 - i / 16) ** 2)).toLocaleString('en-US', {
              minimumFractionDigits: f,
              maximumFractionDigits: f,
              useGrouping: m[2].includes(','),
            }) +
            m[3]
        );
        const roller = document.createElement('span');
        roller.className = 'odometer';
        roller.setAttribute('aria-hidden', 'true');
        roller.innerHTML = [...v, str].map((value) => '<span>' + enc(value) + '</span>').join('');
        el.classList.add('counting');
        el.setAttribute('aria-label', str);
        el.textContent = '';
        el.append(roller);
        const settle = () => {
          if (!roller.isConnected) return;
          el.textContent = str;
          el.classList.remove('counting');
          el.removeAttribute('aria-label');
        };
        resetFX.push(settle);
        const a = run(
          roller,
          { transform: 'translateY(0)' },
          { transform: 'translateY(calc(-1600% / 17))' },
          980,
          110,
          'steps(16,end)'
        );
        a.effect.updateTiming({ fill: 'both' });
        a.onfinish = settle;
        continue;
      }
      if (fx === 'draw') {
        if (!lengths.has(el)) lengths.set(el, el.getTotalLength());
        const length = lengths.get(el);
        const bounds = el.getBBox();
        el.style.transformBox = 'fill-box';
        el.style.transformOrigin = bounds.height
          ? el.getPointAtLength(0).y > el.getPointAtLength(length).y
            ? 'left bottom'
            : 'left top'
          : 'left center';
        run(
          el,
          { transform: 'scale(0.001)', opacity: 0.3 },
          { transform: 'scale(1)', opacity: 1 },
          Math.min(910, 380 + length * 0.72),
          step * 315 + 142,
          'cubic-bezier(.33,.17,.3,1)'
        );
        resetFX.push(() => {
          el.style.removeProperty('transform-origin');
          el.style.removeProperty('transform-box');
        });
        continue;
      }
      const start =
        fx === 'row'
          ? 'translateY(4px)'
          : fx === 'side'
            ? 'translateX(40px)'
            : fx === 'layer'
              ? 'translateY(-32px)'
              : 'translateY(24px)';
      run(
        el,
        { opacity: fx === 'row' ? 0.46 : 0.14, transform: start },
        { opacity: 1, transform: 'translate(0,0)' },
        fx === 'layer' ? 560 : DUR,
        delay
      );
    }
    let count = 0,
      slow = 0,
      prev = 0;
    function check(t) {
      if (stamp !== version || document.hidden) return;
      if (prev) slow = t - prev > 23 ? slow + 1 : Math.max(0, slow - 0.35);
      prev = t;
      if (slow >= 3) {
        performanceMode = true;
        stopFX();
        recoverBudget();
        return;
      }
      if (++count < 105) requestAnimationFrame(check);
    }
    requestAnimationFrame(check);
  }
  function recoverBudget() {
    let previous = 0,
      steady = 0,
      rounds = 0;
    const sample = (t) => {
      if (!performanceMode) return;
      steady = previous && t - previous < 19 ? steady + 1 : 0;
      previous = t;
      if (steady >= 54) {
        performanceMode = false;
        return;
      }
      if (++rounds < 200) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  }
  reduced.addEventListener?.('change', stopFX);

  // 可选配乐。只用浏览器生成波形。无需媒体文件，不访问麦克风或音量设置。
  // 对应 11 幕的主音、和弦与脉冲。相邻镜头的公共音使剪切处保持连贯。
  function makeScore(context) {
    const score = [
      [38, [50, 57, 65, 69, 76], [76, 69, 72, 74]],
      [34, [46, 53, 62, 65, 72], [74, 72, 69, 65]],
      [41, [53, 60, 65, 69, 72], [65, 69, 72, 76]],
      [36, [48, 55, 62, 64, 67], [76, 74, 72, 67]],
      [38, [50, 57, 60, 65, 69], [81, 77, 76, 74]],
      [34, [46, 53, 57, 62, 65], [69, 65, 62, 60]],
      [31, [43, 50, 58, 62, 69], [62, 67, 69, 74]],
      [36, [48, 55, 60, 64, 67], [67, 72, 76, 79]],
      [34, [46, 53, 62, 65, 69], [74, 77, 81, 84]],
      [33, [45, 52, 57, 62, 64], [76, 74, 69, 64]],
      [38, [50, 57, 62, 65, 69], [65, 69, 76, 74]],
    ];
    const master = context.createGain();
    master.gain.value = 0.72;
    const limit = context.createDynamicsCompressor();
    limit.threshold.value = -24;
    limit.ratio.value = 3;
    limit.attack.value = 0.018;
    limit.release.value = 0.3;
    master.connect(limit);
    limit.connect(context.destination);
    const delay = context.createDelay(1);
    delay.delayTime.value = 0.374;
    const echo = context.createGain();
    echo.gain.value = 0.19;
    const warmth = context.createBiquadFilter();
    warmth.type = 'lowpass';
    warmth.frequency.value = 1580;
    master.connect(delay);
    delay.connect(warmth);
    warmth.connect(echo);
    echo.connect(delay);
    echo.connect(limit);
    let active = [],
      bus = null;
    const hz = (n) => 440 * 2 ** ((n - 69) / 12);
    function stop() {
      const t = context.currentTime;
      if (bus) {
        bus.gain.cancelScheduledValues(t);
        bus.gain.setTargetAtTime(0.0001, t, 0.017);
      }
      for (const osc of active) {
        try {
          osc.stop(t + 0.1);
        } catch {}
      }
      active = [];
    }
    function cue(index, seconds, offset = 0) {
      stop();
      bus = context.createGain();
      bus.connect(master);
      bus.gain.value = 0.8;
      const start = context.currentTime + 0.03;
      function note(midi, time, len, gain, attack, pan = 0, detune = 0, drop = false) {
        time -= offset;
        if (time + len <= 0.05) return;
        len += Math.min(0, time);
        time = Math.max(0, time);
        const t = start + time,
          osc = context.createOscillator(),
          env = context.createGain(),
          stereo = context.createStereoPanner();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz(midi), t);
        osc.detune.value = detune;
        if (drop) osc.frequency.exponentialRampToValueAtTime(hz(midi - 17), t + Math.min(0.32, len));
        stereo.pan.value = pan;
        env.gain.setValueAtTime(0.00001, t);
        env.gain.exponentialRampToValueAtTime(gain, t + Math.min(len * 0.2, attack));
        if (attack > 0.4) env.gain.linearRampToValueAtTime(gain * 0.76, t + len * 0.76);
        env.gain.exponentialRampToValueAtTime(0.00001, t + len);
        osc.connect(env);
        env.connect(stereo);
        stereo.connect(bus);
        osc.start(t);
        osc.stop(t + len + 0.02);
        active.push(osc);
      }
      const [bass, pad, melody] = score[index % score.length];
      note(bass, 0, seconds, 0.14, 0.65);
      note(bass + 12, 0.3, seconds - 0.3, 0.035, 1.3, -0.14);
      pad.forEach((n, k) => {
        const time = 0.07 + k * 0.108;
        note(n, time, seconds - time, 0.061 / (1 + k * 0.4), 1.42, -0.55 + k * 0.28, -3);
        note(n, time + 0.035, seconds - time - 0.04, 0.044 / (1 + k * 0.5), 1.1, 0.55 - k * 0.28, 4);
      });
      const busy = [2, 4, 5, 6, 7, 8].includes(index);
      const steps = busy ? 8 : 4;
      for (let j = 0; j < steps; j++) {
        const time = 0.35 + (j * (seconds - 0.45)) / steps;
        const n = melody[busy ? Math.floor(j / 2) : j] + (busy && j % 2 ? -12 : 0);
        const len = Math.min(2.8, seconds - time);
        note(n, time, len, j % 2 ? 0.038 : 0.052, 0.022, j % 2 ? 0.28 : -0.28);
        note(n + 12, time, Math.min(1.1, len), 0.011, 0.012, j % 2 ? 0.38 : -0.38, 3);
        if (busy && j % 2 === 0) note(bass + 12, time, 0.69, 0.064, 0.032);
      }
      note(50, 0.11, 1.15, 0.145, 0.031, 0, 0, true);
      if ([0, 3, 10].includes(index))
        note(89, index === 0 ? 1.56 : index === 3 ? 1.81 : 3.88, 1.62, 0.028, 0.016, 0.2);
    }
    return { cue, stop };
  }

  // 电影编排。先执行页面基础动作，再精确调整镜头内每个动作的时间。
  // 每条时间轴都能暂停及寻址。执行期间不逐帧计算 DOM 布局。
  function direct(root, duration = 7000, shot = 0) {
    if (reduced.matches || performanceMode || !root || !root.animate) return;
    play(root);
    if (!animations.length) return;
    const anim = (el, frames, t = duration, wait = 0, easing = 'linear') => {
      if (!el || animations.length >= MAXFX) return;
      const a = el.animate(frames, { duration: t, delay: wait, easing, fill: 'both' });
      animations.push(a);
      return a;
    };
    const set = (fn, delay, ms) => {
      for (const a of animations) {
        const el = a.effect.target;
        if (!fn(el)) continue;
        a.effect.updateTiming({ delay, duration: ms });
      }
    };
    const scene = $('.scene', root),
      copy = $('.movie-copy', root);
    const intro = shot === 0,
      outro = shot === 10;
    const xform = (transform, offset, easing = 'linear') => ({ transform, offset, easing });
    // 铜箔与基板从装配位置分离。收束镜头按相反顺序合拢。
    if (scene?.classList.contains('scene-package')) {
      const ys = [-102, 76, 207, 346];
      $$('[data-fx="layer"]', scene).forEach((el, i) => {
        const a = animations.find((b) => b.effect.target === el);
        if (!a) return;
        const folded = 'translateY(' + ys[i] + 'px)',
          open = 'translateY(0)';
        a.effect.setKeyframes(
          outro
            ? [xform(open, 0, 'cubic-bezier(.5,0,.2,1)'), xform(folded, 1)]
            : [xform(folded, 0, 'cubic-bezier(.45,.01,.15,1)'), xform(open, 1)]
        );
        a.effect.updateTiming({
          duration: outro ? 2180 : 1950,
          delay: (outro ? 1500 : 230) + i * 86,
          easing: 'linear',
          fill: 'both',
        });
      });
      if (outro) set((el) => el.dataset?.fx === 'flare', 3300, 1400);
    }
    if (scene?.classList.contains('scene-wafer')) {
      const beam = $('[data-fx="beam"]', scene);
      if (beam) {
        beam.style.transformOrigin = 'center top';
        const a = animations.find((x) => x.effect.target === beam);
        a.effect.setKeyframes([
          { transform: 'rotate(-16deg) scaleY(.001)', opacity: 0, offset: 0 },
          { transform: 'rotate(-16deg) scaleY(1)', opacity: 1, offset: 0.12 },
          { transform: 'rotate(16deg)', opacity: 1, offset: 0.7 },
          { transform: 'rotate(-2deg)', opacity: 1, offset: 1 },
        ]);
        a.effect.updateTiming({
          delay: 430,
          duration: duration - 470,
          fill: 'both',
          easing: 'ease-in-out',
        });
      }
    }
    if (scene?.classList.contains('scene-probe')) {
      const el = $('[data-fx="probe"]', scene),
        a = animations.find((x) => x.effect.target === el);
      if (a) {
        a.effect.setKeyframes([
          xform('translateY(-275px)', 0, 'cubic-bezier(.6,.04,.46,1)'),
          xform('translateY(44px)', 0.31),
          xform('translateY(44px)', 0.67, 'ease-out'),
          xform('translateY(-45px)', 1),
        ]);
        a.effect.updateTiming({ duration: duration - 200, fill: 'both', delay: 0, easing: 'linear' });
        set((x) => x.dataset?.fx === 'beam', 1660, 620);
      }
    }
    // 取景从局部转向总貌。复杂剖面只动内部零件，避免对整幅画面再次缩放。
    if (scene && !scene.matches('.scene-stack,.scene-probe')) {
      scene.style.transformOrigin = '52% 53%';
      const start = intro
        ? 'translate(20px,-14px) scale(1.065)'
        : outro
          ? 'translateX(32px) scale(.96)'
          : shot === 2
            ? 'scale(1.01)'
            : 'translate(50px,36px) scale(1.22)';
      const end = outro
        ? 'translate(-22px,-58px) scale(1.065)'
        : shot === 2
          ? 'scale(1.30) translate(-25px,20px)'
          : 'translate(-12px,-10px) scale(1.045)';
      if (intro)
        anim(scene, [
          xform(start, 0),
          xform(start, 0.41, 'ease-in-out'),
          xform('translate(-12px,0px) scale(1.01)', 1),
        ]);
      else if (outro) anim(scene, [xform(start, 0), xform(start, 0.63, 'ease-in-out'), xform(end, 1)]);
      else
        anim(scene, [
          xform(start, 0, 'cubic-bezier(.32,.3,.12,1)'),
          xform(shot === 2 ? 'scale(1.09)' : 'scale(1)', 0.47, 'ease-in-out'),
          xform(end, 1),
        ]);
    }
    if (copy) {
      const title = $('h1', copy),
        lead = $('p', copy);
      const wait = intro ? 1180 : shot === 3 ? 890 : 435;
      for (const a of animations) {
        if (a.effect.target === title || a.effect.target === lead) {
          a.effect.setKeyframes([
            { opacity: 0, transform: 'translateY(32px)' },
            { opacity: 1, transform: 'none' },
          ]);
        }
      }
      set((el) => el === title, wait, 850);
      set((el) => el === lead, wait + 830, 810);
      set((el) => el.classList.contains('odometer'), wait, 1280);
      if (title.hasAttribute('data-count'))
        anim(
          title,
          [
            { opacity: 0, transform: 'translateY(26px)' },
            { opacity: 1, transform: 'none' },
          ],
          480,
          wait - 70,
          EASE
        );
      anim(copy, [
        xform('translateX(-18px)', 0, 'ease-out'),
        xform('translateX(0)', 0.61),
        xform('translateX(8px)', 1),
      ]);
      if (shot === 9)
        anim(
          title,
          [
            { opacity: 0, transform: 'translateY(48px)' },
            { opacity: 1, transform: 'none' },
          ],
          1420,
          550,
          EASE
        );
    }
    set((el) => el.dataset?.fx === 'extend', 2100, 1560);
    for (const a of animations) {
      const el = a.effect.target,
        fx = el.dataset?.fx,
        j = Number(el.dataset?.order || 0);
      if (fx === 'bar') a.effect.updateTiming({ delay: 680 + j * 605, duration: 1180 });
      if (fx === 'point' && el.closest('.trend'))
        a.effect.updateTiming({ delay: 1270 + j * 605, duration: 540 });
      if (fx === 'draw' && el.closest('.slope'))
        a.effect.updateTiming({ delay: 620 + 930 * j, duration: 1030 });
      if (fx === 'point' && el.closest('.slope') && j === 4)
        a.effect.updateTiming({
          delay: 1410 + 930 * $$('.slope g', root).indexOf(el.parentElement),
          duration: 475,
        });
      if (fx === 'slice' && el.closest('.scene-stack'))
        a.effect.updateTiming({ delay: 380 * j + 240, duration: 1280 });
    }
    for (const [i, g] of $$('.slope g', root).entries()) {
      anim($('text:last-child', g), [{ opacity: 0 }, { opacity: 1 }], 400, 1450 + 930 * i);
      anim($('path', g), [{ opacity: 0 }, { opacity: 1 }], 780, 730 + 930 * i);
    }
    const cue = $('.shot-cue', root);
    if (cue)
      anim(
        cue,
        [
          { opacity: 0, transform: 'translateY(18px)' },
          { opacity: 1, transform: 'none' },
        ],
        760,
        Math.round(duration * 0.53),
        EASE
      );
    // 校准光标沿铜线运行，只对预先计算好的路径采样一次。
    for (const [i, light] of $$('.runner', root).entries()) {
      const route = light.previousElementSibling;
      if (!lengths.has(route)) lengths.set(route, route.getTotalLength());
      const len = lengths.get(route);
      const keys = Array.from({ length: 57 }, (_, j) => {
        const p = route.getPointAtLength((len * j) / 56);
        return {
          transform: 'translate(' + p.x + 'px,' + p.y + 'px)',
          opacity: Math.min(1, j / 5, (56 - j) / 5),
        };
      });
      anim(light, keys, Math.round(duration * 0.65), 330 + i * 630, 'linear');
    }
    const curtain = $('.cinema-cut', root);
    if (curtain)
      anim(curtain, [
        { opacity: 1, offset: 0 },
        { opacity: 0, offset: intro ? 0.105 : 0.047 },
        { opacity: 0, offset: outro ? 1 : 0.958 },
        ...(outro ? [] : [{ opacity: 1, offset: 1 }]),
      ]);
    const axis = $('.shot-track', root);
    if (axis) anim(axis, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], duration);
  }
  function tracePaths(i) {
    const pts = [
      'M0 831H193L361 999H823L1074 748H1604L1920 432',
      'M0 910H230L346 1026H741L975 792H1582L1920 454',
      'M0 933H212L333 1054H673L905 822H1578L1920 480',
    ];
    return (
      '<svg aria-hidden="true" class="circuit-flash" viewBox="0 0 1920 1080"><defs><radialGradient id="spot' +
      i +
      '"><stop stop-color="#ffdfaa" stop-opacity=".86"/><stop offset="1" stop-color="#ff6e0e" stop-opacity="0"/></radialGradient></defs>' +
      pts
        .map(
          (p, j) =>
            '<path d="' +
            p +
            '" stroke="#aa754b" stroke-width="1" opacity=".25" fill="none"/><g class="runner" opacity="0"><ellipse rx="56" ry="9" fill="url(#spot' +
            i +
            ')"/><circle r="3.5" fill="#ffe2a4"/></g>'
        )
        .join('') +
      '</svg>'
    );
  }

  // Row lens. Values always come from the source matrix. The same adapter powers
  // the player, the library preview and standalone mounts. Unrecognised tables use
  // a key/value readout. Numeric comparisons require an unambiguous column schema.
  const lensRows = new WeakMap();
  function lensData(p, part, index) {
    const s = p.slots,
      cols = s.columns,
      rows = part.rows || s.rows,
      r = rows[index];
    const read = (i, j) => r.slice(i, j).map(fieldNumber),
      col = (i, j) => cols.slice(i, j);
    const ok = (vals) => vals.every(Number.isFinite);
    const a = {
      rows,
      r,
      cols,
      index,
      kind: 'readout',
      key: r[0],
      name: cols[0],
      summary: r[1],
      label: cols[1],
      explain: '',
      choices: false,
    };
    if (
      p.layout === 'year-compare' &&
      plotEnd(cols) >= 3 &&
      ok(read(1, plotEnd(cols))) &&
      sameUnit(r.slice(1, plotEnd(cols)))
    ) {
      const end = plotEnd(cols),
        isLine = s.graph ? s.graph === '折线' : /匹配率|继任覆盖率|缺口/.test(r[0]);
      let focus = cols.slice(1, end).findLastIndex((c) => !/目标|MBO|计划|预测|预算/.test(c)) + 1;
      if (!focus) focus = 1;
      Object.assign(a, {
        kind: isLine ? 'line' : 'column',
        values: read(1, end),
        ticks: col(1, end),
        raw: r.slice(1, end),
        summary: r[focus],
        label: cols[focus],
        explain: cols[end - 1] + '　' + r[end - 1],
        choices: true,
      });
    } else if (
      cols[1] === '目标' &&
      col(2, 6).length === 4 &&
      col(2, 6).every((c, j) => c.startsWith('Q' + (j + 1))) &&
      ok(read(1, 6))
    ) {
      const present = cols[5].endsWith('E') ? 4 : 5;
      Object.assign(a, {
        kind: 'line',
        values: read(2, 6),
        ticks: col(2, 6),
        raw: r.slice(2, 6),
        limit: fieldNumber(r[1]),
        rule: r[1],
        summary: r[present],
        label: cols[present],
        explain: '目标　' + r[1] + (r[6] ? '　　 状态　' + r[6] : ''),
        choices: true,
      });
    } else if (
      cols.length === 8 &&
      cols[1].startsWith('对标') &&
      ok(read(1, 6)) &&
      r.slice(1, 6).every((v) => v.endsWith('%'))
    ) {
      Object.assign(a, {
        kind: 'dot',
        values: read(1, 6),
        ticks: col(1, 6),
        raw: r.slice(1, 6),
        summary: r[5],
        label: cols[5],
        explain: cols[7] + '　' + r[7],
      });
    } else if (
      cols[2] === '可用月数' &&
      cols[3] === '最低月数' &&
      cols[4]?.startsWith('差额') &&
      rows.length <= 7 &&
      rows.every((v) => Number.isFinite(fieldNumber(v[4])))
    ) {
      Object.assign(a, {
        kind: 'delta',
        values: rows.map((v) => fieldNumber(v[4])),
        ticks: rows.map((v) => v[0]),
        raw: rows.map((v) => v[4]),
        summary: r[4],
        label: cols[4],
        explain: cols[2] + '　' + r[2] + '　　 ' + cols[3] + '　' + r[3],
      });
    } else if (
      cols[2] === '确认异常' &&
      cols[3] === '误报数' &&
      rows.length <= 7 &&
      rows.every(
        (v) =>
          fieldNumber(v[1]) === fieldNumber(v[2]) + fieldNumber(v[3]) &&
          fieldNumber(v[2]) >= 0 &&
          fieldNumber(v[3]) >= 0
      )
    ) {
      Object.assign(a, {
        kind: 'split',
        values: rows.map((v) => fieldNumber(v[1])),
        ticks: rows.map((v) => v[0]),
        raw: rows.map((v) => v[1]),
        summary: r[4],
        label: cols[4],
        explain: cols[5] + '　' + r[5],
      });
    } else if (cols[5] === '量产周' && r.slice(2, 6).every((t) => /W\d{1,2}$/.test(t))) {
      Object.assign(a, {
        kind: 'steps',
        ticks: col(2, 6),
        raw: r.slice(2, 6),
        name: r[1],
        summary: r[5],
        label: cols[5],
        explain: cols[6] + '　' + r[6],
      });
    } else if (cols[1] === '能力项') {
      Object.assign(a, {
        key: r[1],
        name: r[0],
        summary: r[3],
        label: cols[3],
        explain: cols[6] + '　' + r[6],
      });
    }
    return a;
  }
  const lensLabel = (key, text, x, y, anchor = 'middle', cls = '') =>
    figureText('lens.' + key, text, x, y, anchor, cls);
  // Linear axes retain a labelled baseline. Bars always include zero. A dashed segment
  // represents a goal or estimate, a horizontal dotted guide is a supplied threshold.
  function wideTrend(a, kind) {
    const { values: v, ticks, raw, limit } = a,
      all = Number.isFinite(limit) ? [...v, limit] : v;
    let lo = Math.min(...all),
      hi = Math.max(...all);
    const line = kind === 'line';
    if (!line || lo < 0 || hi === lo) {
      lo = Math.min(0, lo);
      hi = Math.max(hi, 0);
    }
    if (hi === lo) hi = lo + 1;
    const span = hi - lo,
      n = v.length;
    const y = (v) => 405 - (300 * (v - lo)) / span,
      x = (j) => 230 + (j * 744) / (n - 1);
    const fmt = (v) =>
      String(+v.toFixed(6)).replace('-', '−') + (raw.every((x) => x.includes('%')) ? '%' : '');
    const goal = (t) => /目标|MBO|计划|预测|预算|Q\dE/.test(t);
    let g = repeat(3, (j) => {
      const v = lo + ((hi - lo) * j) / 2,
        b = y(v);
      return (
        '<path class="lp-grid" d="M138 ' +
        b +
        'H1082"/>' +
        lensLabel('axis.' + j, fmt(v), 121, b + 9, 'end', 'lp-axis')
      );
    });
    if (Number.isFinite(limit)) {
      const b = y(limit);
      g +=
        '<path d="M138 ' +
        b +
        'H1082" data-fx="extend" stroke="#ffb172" stroke-width="3" stroke-dasharray="3 8"/>';
      g += lensLabel(
        'threshold',
        (ticks.at(-1).endsWith('E') ? 'Q4E 为预计值　　 ' : '') + '目标线　' + a.rule,
        1082,
        29,
        'end',
        'lp-hot'
      );
    }
    if (lo < 0 && hi > 0) g += '<path class="lp-mid" d="M110 ' + y(0) + 'H1082"/>';
    if (line)
      for (let j = 1; j < n; j++) {
        const first = x(j - 1),
          second = x(j),
          b = y(v[j - 1]),
          c = y(v[j]);
        g +=
          '<path data-fx="draw" data-order="' +
          (j - 1) +
          '" d="M' +
          first +
          ' ' +
          b +
          'L' +
          second +
          ' ' +
          c +
          '" fill="none" stroke-width="6" stroke="' +
          (goal(ticks[j]) ? '#ffae72' : '#8cede0') +
          '" ' +
          (goal(ticks[j]) ? 'stroke-dasharray="14 10"' : '') +
          '/>';
      }
    v.forEach((value, j) => {
      const c = x(j),
        b = y(value),
        isGoal = goal(ticks[j]),
        color = isGoal ? '#ffae72' : '#88e4d7';
      if (line)
        g +=
          '<circle cx="' +
          c +
          '" cy="' +
          b +
          '" r="11" data-fx="point" data-order="' +
          j +
          '" fill="#082322" stroke-width="5" stroke="' +
          color +
          '"/>';
      else if (value) {
        const top = Math.min(b, y(0)),
          h = Math.abs(b - y(0)),
          fx = value < 0 ? 'downbar' : 'bar';
        g +=
          '<g data-fx="' +
          fx +
          '" data-order="' +
          j +
          '"><rect x="' +
          (c - 61) +
          '" y="' +
          top +
          '" width="110" height="' +
          h +
          '" stroke="' +
          color +
          '" stroke-width="3" fill="' +
          (isGoal ? 'none' : '#1c7c73') +
          '" ' +
          (isGoal ? 'stroke-dasharray="12 8"' : '') +
          '/>' +
          '<path d="M' +
          (c - 61) +
          ' ' +
          top +
          'l18 -10h110l-18 10Z" fill="' +
          color +
          '"/><path d="M' +
          (c + 49) +
          ' ' +
          top +
          'l18 -10v' +
          h +
          'l-18 10Z" fill="' +
          (isGoal ? '#8e491e' : '#145653') +
          '"/></g>';
      }
      const valley = line && value <= (v[j - 1] ?? value) && value <= (v[j + 1] ?? value) && value < hi;
      const ly = (line && valley) || (!line && value < 0) ? b + 49 : b - 34;
      g +=
        '<g data-fx="point" data-order="' +
        j +
        '">' +
        lensLabel('values.' + j, raw[j], c, ly, 'middle', isGoal ? 'lp-big lp-hot' : 'lp-big') +
        '</g>';
      g += lensLabel('ticks.' + j, ticks[j], c, 503, 'middle', isGoal ? 'lp-hot' : 'lp-tick');
    });
    return g;
  }
  function wideRanges(a) {
    const { kind, values: v, ticks, raw, index } = a,
      n = v.length;
    const lo = Math.min(...v),
      hi = Math.max(...v),
      scale = Math.max(0.0000001, ...v.map(Math.abs));
    let g = '';
    if (kind === 'dot') {
      const x = (b) => 300 + (478 * (b - lo)) / (hi - lo || 1);
      const first = +lo.toFixed(4) + '%',
        end = +hi.toFixed(4) + '%';
      g +=
        lensLabel('min', first, 300, 45, 'middle', 'lp-axis') +
        lensLabel('max', end, 778, 45, 'middle', 'lp-axis');
      for (let j = 0; j <= 5; j++) g += '<path class="lp-grid" d="M' + (300 + j * 95.6) + ' 74v408"/>';
      v.forEach((b, j) => {
        const y = 124 + j * 80,
          hot = j === v.length - 1,
          c = hot ? '#ffb073' : '#8ae1d5',
          k = x(b);
        g +=
          lensLabel('item.' + j, ticks[j], 8, y + 8, 'start', hot ? 'lp-hot' : '') +
          '<path class="lp-grid" d="M252 ' +
          y +
          'H827"/>';
        g +=
          '<path data-fx="extend" data-order="' +
          j +
          '" d="M300 ' +
          y +
          'H' +
          k +
          '" stroke="' +
          c +
          '" stroke-width="3"/><circle data-fx="point" data-order="' +
          j +
          '" cx="' +
          k +
          '" cy="' +
          y +
          '" r="12" fill="' +
          c +
          '"/>';
        g += lensLabel('amount.' + j, raw[j], 1080, y + 11, 'end', hot ? 'lp-big lp-hot' : 'lp-big');
      });
    } else if (kind === 'delta') {
      g +=
        '<path class="lp-mid" d="M570 58V480"/>' + lensLabel('origin', '0', 570, 36, 'middle', 'lp-axis');
      g +=
        lensLabel('less', '低于最低月数', 251, 36, 'start', 'lp-hot') +
        lensLabel('more', '高于最低月数', 894, 36, 'end', 'lp-axis');
      v.forEach((b, j) => {
        const y = 64 + ((j + 0.5) * 420) / n,
          w = (323 * Math.abs(b)) / scale,
          col = b < 0 ? '#ff9f65' : j === index ? '#9aefe4' : '#43988c';
        g +=
          lensLabel('item.' + j, ticks[j], 8, y + 8, 'start', j === index ? 'lp-hot' : '') +
          '<path class="lp-grid" d="M224 ' +
          y +
          'H917"/>';
        g += b
          ? '<rect x="' +
            (b < 0 ? 570 - w : 570) +
            '" y="' +
            (y - 13) +
            '" width="' +
            w +
            '" height="26" fill="' +
            col +
            '" data-order="' +
            j +
            '" data-fx="' +
            (b < 0 ? 'reverse' : 'extend') +
            '"/>'
          : '<circle cx="570" cy="' + y + '" r="7" fill="#fff"/>';
        g += lensLabel(
          'amount.' + j,
          raw[j],
          1090,
          y + 10,
          'end',
          j === index || b < 0 ? 'lp-big lp-hot' : 'lp-big'
        );
      });
    } else if (kind === 'split') {
      g +=
        lensLabel('confirmed', '确认异常', 245, 44, 'start', 'lp-mint') +
        lensLabel('unexpected', '误报', 436, 44, 'start', 'lp-hot') +
        lensLabel('sum', '提示数', 1090, 44, 'end', 'lp-axis');
      v.forEach((b, j) => {
        const y = 76 + ((j + 0.5) * 404) / n,
          w = (642 * b) / scale,
          c = (642 * fieldNumber(a.rows[j][2])) / scale;
        g +=
          lensLabel('item.' + j, ticks[j], 8, y + 8, 'start', j === index ? 'lp-hot' : '') +
          '<path class="lp-grid" d="M245 ' +
          y +
          'H897"/>';
        g +=
          '<rect x="245" y="' +
          (y - 14) +
          '" width="' +
          c +
          '" height="28" fill="#75cdc1" data-fx="extend" data-order="' +
          j +
          '"/><rect x="' +
          (245 + c) +
          '" y="' +
          (y - 14) +
          '" width="' +
          Math.max(0, w - c) +
          '" height="28" fill="#ffa466" data-fx="extend" data-order="' +
          (j + 2) +
          '"/>';
        g += lensLabel(
          'amount.' + j,
          raw[j],
          1090,
          y + 10,
          'end',
          j === index ? 'lp-big lp-hot' : 'lp-big'
        );
      });
    }
    return g;
  }
  function lensGraphic(a, kind) {
    if (kind === 'readout') {
      const lines = a.r.map((value, j) => [a.cols[j], value]).slice(1);
      return (
        '<div class="lp-record">' +
        lines
          .map(
            ([key, value], j) =>
              '<div data-fx="row">' +
              slot('lens.term.' + j, key) +
              slot('lens.info.' + j, value, 'lp-entry') +
              '</div>'
          )
          .join('') +
        '</div>'
      );
    }
    let body = '';
    if (kind === 'steps') {
      a.raw.forEach((value, j) => {
        const x = 144 + j * 264,
          gold = j === 3 ? 'lp-hot' : 'lp-mint';
        if (j < 3)
          body +=
            '<path data-fx="extend" data-order="' +
            j +
            '" stroke="#84dbcd" stroke-width="4" d="M' +
            x +
            ' 256h264"/>';
        body +=
          '<g data-fx="point" data-order="' +
          j +
          '"><path fill="' +
          (j === 3 ? '#ffae72' : '#92e4da') +
          '" d="M' +
          (x - 16) +
          ' 251l11 -11h21v32h-32Z"/>' +
          lensLabel('when.' + j, a.ticks[j], x, 201, 'middle', 'lp-axis') +
          lensLabel('phase.' + j, value, x, 336, 'middle', 'lp-big ' + gold) +
          '</g>';
      });
    } else body = kind === 'column' || kind === 'line' ? wideTrend(a, kind) : wideRanges(a);
    return (
      '<svg viewBox="0 0 1104 544" role="img" aria-label="' +
      enc(a.key + '　' + a.ticks.map((t, i) => t + ' ' + a.raw[i]).join('；')) +
      '">' +
      body +
      '</svg>'
    );
  }
  function lensHTML(p, part, index, style = '') {
    const a = lensData(p, part, index);
    const kind = a.choices && ['column', 'line'].includes(style) ? style : a.kind;
    const start = Math.max(0, Math.min(a.rows.length - 3, index - 1));
    const names = {
      column: '柱形对照',
      line: '折线趋势',
      dot: '良率对标',
      steps: '计划节点',
      delta: '库存余缺',
      split: '提示构成',
      readout: '明细记录',
    };
    const context =
      '<table class="lp-table"><thead><tr>' +
      a.cols.map((h, j) => slot('lens.col.' + j, h, '', 'th')).join('') +
      '</tr></thead><tbody>' +
      a.rows
        .slice(start, start + 3)
        .map(
          (values, j) =>
            '<tr data-lens-at="' +
            (start + j) +
            '" class="' +
            (start + j === index ? 'lp-selected' : '') +
            '">' +
            values.map((v, k) => slot('lens.row.' + (start + j) + '.' + k, v, '', 'td')).join('') +
            '</tr>'
        )
        .join('') +
      '</tbody></table>';
    const button = (act, text, disabled = false) =>
      '<button data-lens="' + act + '" ' + (disabled ? 'disabled' : '') + '>' + enc(text) + '</button>';
    const headline = a.key.length > 14 ? 'lp-item small-key' : 'lp-item';
    const read = a.summary.length > 12 ? 'lp-stat small-key' : 'lp-stat';
    const foot =
      (customPage(p) ? '' : '虚构数据　 /　 ') + names[kind] + (a.choices ? '　　 V 切换图形' : '');
    return (
      '<section class="sheet night loupe" data-kind="' +
      kind +
      '" aria-label="放大讲解" data-layout="zoom">' +
      '<div class="lp-heading">' +
      slot('lens.id', P(p.pageNo) + '　 /　' + p.title, 'lp-source') +
      slot(
        'lens.position',
        '第 ' +
          (index + 1 + (part.offset || 0)) +
          ' 行　 /　 共 ' +
          (p.slots.rows?.length || p.slots.rows_a.length + p.slots.rows_b.length) +
          ' 行',
        ''
      ) +
      '</div>' +
      '<div class="lp-focus"><div class="lp-details">' +
      slot('lens.name', a.name, 'lp-axis', 'div') +
      slot('lens.label', a.key, headline, 'div', 'data-fx="up"') +
      slot('lens.basis', a.label, 'lp-basis', 'div') +
      slot(
        'lens.summary',
        a.summary,
        read,
        'div',
        kind === 'steps' || kind === 'readout' ? 'data-fx="up"' : 'data-count'
      ) +
      (a.explain ? slot('lens.explain', a.explain, 'lp-note', 'div', 'data-fx="side"') : '') +
      '</div><div class="lp-figure">' +
      lensGraphic(a, kind) +
      '</div></div>' +
      '<div class="lp-context">' +
      context +
      '</div><footer>' +
      slot('lens.hint', foot, 'proof') +
      '<div>' +
      (a.choices ? button('swap', kind === 'column' ? '切换折线' : '切换柱形') : '') +
      button('prev', '← 上一行', !index) +
      button('next', '下一行 →', index === a.rows.length - 1) +
      button('close', '返回原表　×') +
      '</div></footer></section>'
    );
  }
  function releaseLens(root) {
    if (!root || !lensRows.has(root)) return;
    const { layer } = lensRows.get(root);
    stopFX();
    layer.remove();
    lensRows.delete(root);
    for (const el of $$(':scope > [data-before-lens]', root)) {
      el.inert = false;
      el.removeAttribute('data-before-lens');
    }
  }
  function openLens(root, p, index, style = '', still = false) {
    if (!root || !p?.slots?.columns || !root.querySelector('.matrix')) return { ok: false, issues: [] };
    const part = plates(p)[Number(root.dataset.plate) || 0],
      rows = part.rows || p.slots.rows;
    let current = index;
    if (current === undefined) {
      const selected = $('.matrix tr.chosen', root);
      let def = p.slots.focusRow ? Number(p.slots.focusRow) - 1 : 0;
      if (!p.slots.focusRow && p.layout === 'year-compare') {
        const key = chartData(p.slots)?.key;
        def = Math.max(
          0,
          rows.findIndex((r) => r[0] === key)
        );
      }
      if (p.slots.columns[2] === 'Q1' && rows.length >= 3) def = 2;
      current = selected ? selected.sectionRowIndex : def;
    }
    if (!Number.isInteger(current) || current < 0 || current >= rows.length)
      return { ok: false, issues: [] };
    const html = lensHTML(p, part, current, style),
      probe = ensureTools();
    probe.innerHTML = html;
    const layer = probe.firstElementChild;
    const issues = inspectSheet(layer, p.pageNo).errors;
    probe.replaceChildren();
    if (issues.length) return { ok: false, issues };
    stopFX();
    releaseLens(root);
    for (const el of root.children)
      if (!el.inert) {
        el.dataset.beforeLens = '';
        el.inert = true;
      }
    root.append(layer);
    const activate = (cmd) => {
      if (cmd === 'close') {
        releaseLens(root);
        return;
      }
      const target =
        typeof cmd === 'number' ? cmd : current + (cmd === 'prev' ? -1 : cmd === 'next' ? 1 : 0);
      const nextStyle =
        cmd === 'swap' ? (layer.dataset.kind === 'line' ? 'column' : 'line') : layer.dataset.kind;
      if (target < 0 || target >= rows.length) return;
      return openLens(root, p, target, nextStyle);
    };
    layer.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lens]'),
        row = e.target.closest('[data-lens-at]');
      if (btn) activate(btn.dataset.lens);
      else if (row) activate(Number(row.dataset.lensAt));
    });
    const view = { ok: true, issues: [], layer, index: current, activate, close: () => releaseLens(root) };
    lensRows.set(root, view);
    if (!still) play(layer);
    return view;
  }

  // Interaction is added once on a container. The same handlers power the live deck and the library.
  function clearFocus(root) {
    for (const e of $$('.chosen,.muted-series,.lit', root))
      e.classList.remove('chosen', 'muted-series', 'lit');
  }
  function selectAt(root, el, page) {
    if (!root || !el || !page) return;
    const picked = el.classList.contains('chosen');
    const isLine = el.matches('.slope g'),
      row = el.matches('.compare tbody tr');
    stopFX();
    clearFocus(root);
    if (!picked) el.classList.add('chosen');
    if (row) {
      const s = page.slots,
        selected = el.sectionRowIndex;
      const d = chartData(picked ? s : { ...s, rows: [s.rows[selected]] });
      const fig = $('.trend', root),
        holder = $('.year-main', root);
      if (fig && !d) {
        fig.remove();
        holder?.classList.remove('graphical');
      }
      if (d && holder) {
        const graph = document.createElement('div');
        graph.innerHTML = trend(d, 'x' + page.pageNo);
        isolate(graph);
        const next = graph.firstElementChild;
        if (fig) fig.replaceWith(next);
        else {
          holder.prepend(next);
          holder.classList.add('graphical');
        }
        play(next);
      }
    }
    if (isLine) {
      if (!picked) for (const g of $$('.slope g', root)) if (g !== el) g.classList.add('muted-series');
      play(picked ? el.parentElement : el);
    }
    if (!isLine && !row && !reduced.matches && !performanceMode) {
      animations.push(
        el.animate(
          [
            { opacity: 0.56, transform: 'translateX(-6px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 330, easing: EASE }
        )
      );
    }
  }
  const selectable =
    '.matrix tbody tr,.outline tbody tr,.slope g,.mile,.actionrow:not(.aheader),.krow,.team,.step,.quads section,.hlcol>div';
  function wire(host, getPage) {
    const activate = (e) => {
      const row = e.target.closest(selectable);
      if (!row || !host.contains(row) || e.target.closest('button') || window.getSelection()?.toString())
        return;
      const root = row.closest('.sheet');
      if (!root) return;
      const page = getPage(+root.dataset.page);
      selectAt(root, row, page);
    };
    const enlarge = (e) => {
      const row = e.target.closest('.matrix tbody tr');
      if (!row || !host.contains(row) || document.body.matches('.reading,.plain')) return;
      window.getSelection()?.removeAllRanges();
      const root = row.closest('.sheet'),
        page = getPage(+root.dataset.page);
      if (root && page) {
        const request = new CustomEvent('deckfocus', {
          bubbles: true,
          cancelable: true,
          detail: { pageNo: page.pageNo, index: row.sectionRowIndex },
        });
        if (root.dispatchEvent(request)) openLens(root, page, row.sectionRowIndex);
      }
    };
    host.addEventListener('click', activate);
    host.addEventListener('dblclick', enlarge);
    return () => {
      host.removeEventListener('click', activate);
      host.removeEventListener('dblclick', enlarge);
    };
  }
  function pause() {
    for (const a of animations) if (a.playState === 'running') a.pause();
  }
  function resume() {
    for (const a of animations) if (a.playState === 'paused') a.play();
  }
  function seek(fraction) {
    const n = Math.max(0, Math.min(1, Number(fraction) || 0));
    const duration = Math.max(0, ...animations.map((a) => a.effect.getComputedTiming().endTime));
    for (const anim of animations) {
      anim.pause();
      anim.currentTime = n * duration;
    }
  }
  function speed(rate = 1) {
    if (Number.isFinite(rate))
      for (const a of animations) a.playbackRate = Math.max(0.25, Math.min(2, rate));
  }
  const demoList = [
    [1, '封装分层', '分层入场，铜线高光扫过芯片。', 'scene'],
    [3, '晶圆扫描', '物镜下降，检测光束投向晶圆。可点选表格行。', 'scene'],
    [6, '批量点亮', '每三行一组入场。点击一行聚焦，再点一次解除。', 'matrix'],
    [7, '仪表与计数', '数字与分段圆弧同步定格。分项可逐条聚焦。', 'dial'],
    [8, '柱体与表格联动', '点右表任一成本行，柱体按该行数值重新生长。', 'trend'],
    [10, '产出构成', '总量计数，FT 与 DIMM 按产出占比依次展开。', 'composition'],
    [11, '时间轴追踪', '按时间显示节点，点击里程碑聚焦。', 'timeList'],
    [12, '产线运输', '机台分排落位，搬运车沿输送轨道移动。', 'plant'],
    [13, '探针接触', '针组下降并在焊盘处点亮。', 'scene'],
    [14, '组织分支', '先出现管理范围，再按组揭示人数和分工。', 'org'],
    [15, '阶段推进', '按阶段展开连接线，点击某一阶段聚焦。', 'body'],
    [16, '多层堆叠', '八层裸片逐片落位，再锁定顶部高光。', 'scene'],
    [18, '折线追踪', '三组起止读数按顺序连接。点击端点或名称单独追踪一组。', 'lineChart'],
    [19, '超限分盘', '30 行保持一个页号，用上一盘、下一盘切换。', 'drawTable'],
    [20, '电路通电', '线路分向点亮，核心模块落位。', 'scene'],
    [23, '厂务通道', '沿设备通道推进，运载车由远及近。', 'scene'],
    [33, '趋势与目标', '点击右侧行名切换趋势，目标期用虚线。', 'trend'],
    [28, '厂房与吊装', '分阶段显露厂房，伸展吊索。', 'scene'],
    [54, '风险逐项复核', '点击表内任一风险项，保留完整数据和单位。', 'selectAt'],
    [17, '良率标尺', '五组数据在同一条良率刻度上定位。下方可选择相邻产品。', 'wideRanges', 0],
    [19, '导入周次', '以工序顺序展开工程、验证、小批量与量产周次。', 'lensGraphic', 0],
    [24, '季度目标线', '橙色虚线为目标和预计区段。切换到下一行可看负向数据。', 'wideTrend', 2],
    [39, '备料余缺', '从零向左或向右展开库存差额，突出选中材料。', 'wideRanges', 0],
    [48, '异常构成', '逐行展开确认异常与误报构成。两项合计等于提示数。', 'wideRanges', 0],
  ];
  const sourceMap = {
    sameUnit,
    plotEnd,
    fieldNumber,
    openLens,
    lensData,
    lensHTML,
    lensGraphic,
    wideTrend,
    wideRanges,
    evidence,
    bindImages,
    makeScore,
    direct,
    tracePaths,
    body,
    scene,
    plant,
    composition,
    org,
    timeList,
    lineChart,
    matrix,
    trend,
    dial,
    drawTable,
    selectAt,
    play,
    motionPlan,
    wire,
    chartData,
    sheet,
    validate,
    inspectSheet,
  };
  function rules() {
    return {
      version: 1,
      shape: {
        pageNo: '连续正整数',
        layout: '原型名',
        title: '最多42个字符',
        slots: '按原型必填',
        notes: '可选，最多600个字符',
      },
      meaning: {
        number: '文本字符上限，数字和单位一起用字符串表示',
        arrayOf: '数组子项，min 和 max 限制条数',
        values: '枚举',
        optional: '可选字段',
        count: '非负整数',
        pos: '正整数',
        ratio: '[IMG 16:9] 等图位，宽高比 1 至 21/9',
      },
      policy: [
        '完整换稿时先用 DeckFX.asManuscript(数组) 标记副本，主稿演练页直接调用。',
        '多期对照的 graph 可选柱形或折线，focusRow 从 1 起计，使用指标名后的至多四列数字。实际与目标在表头区分。',
        'image-hero 可填写 ref，chart-insight 可填写 figures。整稿另存时图号对应所选文件的不含扩展名的名称。',
        '只生成 JSON 内容，不填样式、坐标、HTML、URL 或脚本。',
        '不臆造业务事实，保留原始单位和日期。',
        '先运行 DeckFX.lint(完整数组) 校验格式，再在浏览器运行 DeckFX.check(完整数组)，按 issues 内的 path、msg、fix 修订。',
        '每行格数必须匹配表头，超过 15 行自动按原序分盘。',
        '多图用 chart-insight 的 figures，按顺序给出 ref、ratio、caption。由调用端传入已获准使用的本机图片映射，不能填路径或网址。',
        '图表通过原型选择统一动作。动画失败必须保留终值。',
      ],
      layouts: Object.fromEntries(
        Object.keys(specs).map((k) => [k, { name: layoutNames[k], use: usage[k], slots: specs[k] }])
      ),
      examples: demoList.map(([pageNo, title, use, implementation]) => ({
        pageNo,
        title,
        use,
        implementation,
      })),
    };
  }

  const css = `
:root {
  --ink: #142c2c;
  --deep: #073b3c;
  --night: #062f33;
  --teal: #075c58;
  --paper: #fcfdfb;
  --mute: #485b5c;
  --rule: #c6d5d1;
  --pale: #e5f1ed;
  --mist: #f0f4f2;
  --accent: #a5370b;
  --hot: #ffab7b;
  --ice: #bfd9d3;
  --chrome: #112728;
  --S: 24px;
  --M: 32px;
  --L: 56px;
  --inset: 96px;
  --grid: 8px;
  --bar: 48px;
  font-family: 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif;
  font-variant-numeric: tabular-nums lining-nums;
  color: var(--ink);
  background: #e6ebe9;
}
* {
  box-sizing: border-box;
}
body,
h1,
h2,
h3,
p,
blockquote,
figure {
  margin: 0;
}
button,
input,
textarea,
select {
  font: inherit;
  color: inherit;
}
button {
  appearance: none;
  cursor: pointer;
  border: 0;
  background: transparent;
  padding: 0;
  text-align: inherit;
}
button:disabled {
  opacity: 0.48;
  cursor: default;
}
button:focus-visible,
select:focus-visible,
input:focus-visible,
textarea:focus-visible {
  outline: 3px solid var(--hot);
  outline-offset: 3px;
}
button:focus:not(:focus-visible) {
  outline: none;
}
button,
select {
  touch-action: manipulation;
}
b,
strong,
.strong,
h1,
h2,
h3 {
  font-weight: 650;
}
h1,
h2,
h3,
.strong {
  color: var(--deep);
}
[hidden] {
  display: none !important;
}
.sheet {
  position: relative;
  isolation: isolate;
  width: 1920px;
  height: 1080px;
  background: var(--paper);
  color: var(--ink);
  font-size: var(--S);
  line-height: 32px;
  overflow: hidden;
  flex: none;
}
.sheet header {
  position: absolute;
  left: var(--inset);
  right: var(--inset);
  top: 64px;
  display: flex;
  align-items: center;
  height: 80px;
}
.sheet h1 {
  font-size: var(--L);
  line-height: 1.22;
  letter-spacing: -0.025em;
}
.sheet header h1 {
  white-space: nowrap;
}
.sheet h2 {
  font-size: var(--M);
  line-height: 1.4;
}
.sheet h3 {
  font-size: var(--S);
  line-height: 1.4;
}
.content {
  position: absolute;
  inset: 184px var(--inset) 112px;
}
.sheet footer {
  position: absolute;
  bottom: 40px;
  left: var(--inset);
  right: var(--inset);
  font-size: var(--S);
  line-height: 32px;
  color: var(--mute);
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.sheet footer > div {
  display: flex;
  gap: 32px;
  align-items: center;
}
.sheet .number {
  font-weight: 600;
  letter-spacing: 0.03em;
  color: var(--deep);
}
.proof {
  display: inline-flex;
  align-items: center;
  gap: 16px;
}
.proof:before {
  content: '';
  display: inline-block;
  width: 24px;
  height: 16px;
  background: var(--teal);
  clip-path: polygon(25% 0, 100% 0, 100% 100%, 0 100%, 0 38%);
}
.origin {
  border-left: 2px solid var(--rule);
  padding-left: 32px;
}
.accent,
.plate-status {
  color: var(--accent);
  font-weight: 650;
}
.night {
  background: var(--night);
  color: var(--paper);
}
.night h1,
.night .number {
  color: var(--paper);
}
.night .proof:before {
  background: var(--hot);
}
.night footer {
  color: var(--ice);
}
.night .origin {
  border-color: #477273;
}
.cover,
.section-divider,
.closing,
.quote-page {
  --M: 36px;
  --L: 88px;
}
.cover {
  --L: 104px;
}
.cover .content,
.section-divider .content,
.closing .content,
.quote-page .content,
.toc .content {
  inset: 0;
}
.engineering {
  position: absolute;
  right: 16px;
  top: 32px;
  width: 960px;
  height: 1000px;
  pointer-events: none;
}
.front {
  position: absolute;
  top: 280px;
  left: var(--inset);
  width: 880px;
}
.kicker {
  text-transform: uppercase;
  color: var(--hot);
  font-weight: 600;
  letter-spacing: 0.14em;
  line-height: 40px;
}
.front h1 {
  margin: 48px 0 32px;
  letter-spacing: 0.005em;
}
.front .subtitle {
  font-size: var(--M);
  color: var(--ice);
  line-height: 56px;
  white-space: pre-line;
  max-width: 824px;
  text-wrap: balance;
}
.imprint {
  position: absolute;
  left: var(--inset);
  bottom: 176px;
  line-height: 40px;
}
.imprint .meta {
  margin-top: 8px;
  color: var(--ice);
}
.section-inner {
  position: absolute;
  left: var(--inset);
  width: 872px;
  top: 192px;
}
.section-inner h1 {
  margin: 64px 0 40px;
  text-wrap: balance;
}
.section-inner .lead {
  font-size: var(--M);
  line-height: 56px;
  color: var(--ice);
  max-width: 800px;
  text-wrap: pretty;
}
.section-inner .stat {
  display: inline-block;
  margin-top: 120px;
  font-size: var(--M);
  line-height: 56px;
  font-weight: 600;
  color: var(--hot);
  text-wrap: balance;
}
.section-divider .engineering {
  width: 920px;
  right: 40px;
}
.toc {
  --M: 44px;
  --L: 72px;
}
.index-lead {
  position: absolute;
  top: 160px;
  left: 96px;
  width: 504px;
}
.index-count {
  margin-top: 32px;
  color: var(--accent);
  font-weight: 600;
  font-size: var(--M);
  line-height: 56px;
}
.toc .toc {
  position: absolute;
  left: 664px;
  right: 96px;
  top: 96px;
  bottom: 136px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.tocentry {
  flex: 1;
  display: grid;
  grid-template-columns: 120px 1fr 88px;
  gap: 32px;
  align-items: center;
  border-bottom: 2px solid var(--rule);
  max-height: 224px;
}
.tocentry:hover .toc-title {
  color: var(--accent);
}
.tocentry:last-child {
  border: 0;
}
.toc-no,
.toc-title {
  font-size: var(--M);
  font-weight: 600;
  color: var(--deep);
  line-height: 56px;
}
.toc-no {
  color: var(--accent);
}
.toc-topics {
  margin-top: 12px;
  color: var(--mute);
}
.toc-page {
  text-align: right;
  color: var(--teal);
  font-weight: 650;
}
.quads {
  display: grid;
  grid-template: 1fr 1fr / 1fr 1fr;
  gap: 48px 96px;
  height: 100%;
}
.quads section {
  align-self: stretch;
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 24px 0;
}
.qtitle {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
}
.qtitle h2 {
  white-space: nowrap;
}
.qkpi {
  font-weight: 600;
  color: var(--teal);
}
.quads p {
  line-height: 40px;
  text-wrap: pretty;
}
.qgap {
  margin-top: auto;
  color: var(--accent);
  font-weight: 550;
}
.quads:after,
.quads:before {
  content: '';
  position: absolute;
  background: var(--rule);
  pointer-events: none;
}
.quads:after {
  height: 2px;
  left: 0;
  right: 0;
  top: 50%;
}
.quads:before {
  width: 2px;
  left: 50%;
  top: 16px;
  bottom: 16px;
}
.big-table,
.split-plates {
  --L: 48px;
}
.big-table header,
.split-plates header {
  top: 40px;
}
.big-table .content,
.split-plates .content {
  top: 144px;
}
.matrix {
  width: 100%;
  border-spacing: 0;
  table-layout: auto;
  white-space: nowrap;
  line-height: 32px;
  font-size: var(--S);
  text-align: left;
}
.matrix td,
.matrix th {
  padding: 0 16px;
  border-bottom: 1px solid var(--rule);
  font-weight: 450;
  vertical-align: middle;
  height: 48px;
}
.matrix.c9 td,
.matrix.c9 th {
  padding: 0 12px;
}
.matrix th {
  font-weight: 600;
  color: var(--deep);
}
.matrix thead th {
  height: 48px;
  border: 0;
  background: var(--deep);
  color: var(--paper);
  font-weight: 550;
}
.matrix .numeric {
  text-align: right;
}
.matrix .focus-col {
  background: var(--pale);
  color: var(--deep);
  font-weight: 650;
}
.matrix thead .focus-col {
  background: var(--teal);
  color: var(--paper);
}
.matrix .accent {
  color: var(--accent);
  font-weight: 650;
}
.matrix .emph {
  color: var(--teal);
  font-weight: 600;
}
.table-note {
  color: var(--mute);
  line-height: 32px;
  margin-top: 16px;
}
.matrix.medium td,
.matrix.medium tbody th {
  height: 64px;
}
.matrix.sparse td,
.matrix.sparse tbody th {
  height: 88px;
  font-size: var(--M);
  line-height: 40px;
}
.matrix.sparse thead th,
.matrix.medium thead th {
  height: 64px;
}
.tablebox:has(.sparse) {
  margin-top: 72px;
}
.tablebox:has(.sparse) .table-note,
.tablebox:has(.medium) .table-note {
  margin-top: 40px;
}
.has-split .matrix.dense td,
.has-split .matrix.dense tbody th {
  height: 44px;
}
.plates {
  display: flex;
  align-items: center;
  gap: 32px;
  height: 56px;
}
.plate-select {
  margin-left: auto;
  display: flex;
  gap: 32px;
  align-items: center;
}
.plate-select button {
  color: var(--teal);
  font-weight: 650;
}
.plate-select button:disabled {
  opacity: 1;
  color: var(--mute);
  font-weight: 400;
}
.years,
.flows {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 64px;
}
.compare td,
.compare tbody th {
  font-size: var(--M);
  line-height: 48px;
  height: 88px;
  padding: 0 24px;
  border-bottom: 2px solid var(--rule);
}
.compare thead th {
  height: 64px;
  padding: 0 24px;
  background: transparent;
  color: var(--mute);
  border-bottom: 2px solid var(--deep);
}
.compare thead .focus-col {
  background: var(--deep);
}
.compare:has(tbody tr:nth-child(7)) tbody :is(td, th) {
  height: 72px;
}
.compare:has(tbody tr:nth-child(6):last-child) tbody :is(td, th) {
  height: 80px;
}
.compare tbody th {
  font-weight: 550;
}
.verdict-strip {
  font-size: var(--M);
  line-height: 48px;
  color: var(--teal);
  font-weight: 550;
  text-wrap: pretty;
  max-width: 1648px;
}
.kpi-page,
.kpi-hero {
  --M: 48px;
  --L: 136px;
}
.kpi-page h1,
.kpi-hero h1 {
  font-size: var(--M);
}
.kpi-layout {
  display: grid;
  grid-template-columns: 640px 1fr;
  gap: 88px;
  height: 100%;
  align-items: center;
}
.main-kpi {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}
.hero-label {
  font-size: var(--M);
  font-weight: 600;
  line-height: 64px;
  color: var(--deep);
}
.hero-value {
  font-size: var(--L);
  line-height: 1.18;
  letter-spacing: -0.045em;
  font-weight: 650;
  margin: 24px 0;
  color: var(--deep);
  white-space: nowrap;
}
.hero-sub {
  margin-bottom: 32px;
  line-height: 40px;
  color: var(--mute);
  max-width: 592px;
}
.kpis {
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.krow {
  display: grid;
  grid-template-columns: 21% 25% 42% 12%;
  align-items: center;
  min-height: 68px;
  line-height: 32px;
  border-bottom: 1px solid var(--rule);
}
.krow:last-child {
  border: 0;
}
.krow .kval {
  color: var(--deep);
  font-weight: 650;
}
.krow .kextra {
  color: var(--mute);
  white-space: normal;
}
.krow .verdict {
  justify-self: end;
}
.verdict {
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: var(--teal);
  white-space: nowrap;
}
.verdict:before {
  content: '';
  width: 12px;
  height: 12px;
  background: currentColor;
  border-radius: 50%;
}
.verdict.warn,
.verdict.gap {
  color: var(--accent);
}
.verdict.warn:before {
  border: 3px solid currentColor;
  width: 10px;
  height: 10px;
  background: transparent;
}
.verdict.gap:before {
  border-radius: 0;
  transform: rotate(45deg);
}
.few .krow {
  min-height: 112px;
}
.few .kval {
  font-size: var(--M);
  line-height: 56px;
  letter-spacing: -0.03em;
}
.few .krow {
  grid-template-columns: 22% 32% 36% 10%;
}
.kpi-hero .kpi-layout {
  grid-template-columns: 824px 1fr;
  gap: 72px;
}
.kpi-hero .few .kval {
  font-size: var(--S);
  line-height: 40px;
}
.kpi-hero .few .krow {
  grid-template-columns: 24% 28% 36% 12%;
}
.hl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 96px;
  height: 100%;
}
.hlcol {
  display: flex;
  flex-direction: column;
  gap: 48px;
  justify-content: center;
}
.hlcol h2 {
  font-size: var(--M);
  line-height: 48px;
}
.hlcol h3 {
  font-weight: 650;
  line-height: 40px;
  margin-bottom: 16px;
}
.hlcol p {
  line-height: 40px;
  text-wrap: pretty;
  color: var(--ink);
}
.hlcol:last-child h2 {
  color: var(--accent);
}
.hl:after {
  content: '';
  position: absolute;
  left: 50%;
  top: 48px;
  bottom: 48px;
  width: 2px;
  background: var(--rule);
}
.timelines {
  display: grid;
  grid-template-columns: 1fr 1fr;
  height: 100%;
  align-items: center;
  gap: 88px;
}
.timecol {
  align-self: start;
  display: flex;
  flex-direction: column;
  padding-top: 8px;
}
.mile {
  height: 112px;
  display: grid;
  align-items: baseline;
  grid-template-columns: 136px 1fr 56px;
  column-gap: 32px;
  padding-top: 8px;
  position: relative;
}
.when {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--teal);
}
.event {
  position: relative;
}
.event:before {
  content: '';
  position: absolute;
  left: -24px;
  top: 16px;
  width: 2px;
  height: 112px;
  background: var(--rule);
}
.mile:last-child .event:before {
  display: none;
}
.event:after {
  content: '';
  position: absolute;
  left: -30px;
  top: 10px;
  width: 14px;
  height: 14px;
  background: var(--teal);
  border-radius: 50%;
}
.event span {
  display: block;
}
.desc {
  margin-top: 8px;
  color: var(--mute);
}
.mile .flag {
  justify-self: end;
  color: var(--teal);
  font-weight: 600;
}
.mile:is(.RISK, .WARN) .flag,
.mile:is(.RISK, .WARN) .when {
  color: var(--accent);
}
.mile:is(.RISK, .WARN) .event:after {
  background: var(--accent);
}
.PLAN .event:after {
  width: 10px;
  height: 10px;
  border: 2px solid var(--teal);
  background: var(--paper);
}
.PLAN .flag {
  color: var(--mute);
}
.airy .mile,
.airy .event:before {
  height: 152px;
}
.airy .timecol {
  align-self: center;
}
.airy .event .strong {
  font-size: var(--M);
  line-height: 40px;
}
.image-hero {
  --M: 48px;
  --L: 88px;
}
.image-hero h1 {
  font-size: var(--M);
}
.view {
  display: grid;
  grid-template-columns: 1336px 1fr;
  align-items: center;
  gap: 96px;
  height: 100%;
}
.imgshell {
  display: grid;
  place-items: center;
  width: 100%;
  height: 592px;
}
.imgblank {
  width: min(100%, calc(592px * var(--ar)));
  background: var(--mist);
  position: relative;
  display: grid;
  place-items: center;
  color: var(--deep);
  border: 2px solid var(--rule);
}
.imgblank svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  color: #afc6c0;
}
.imgname {
  background: var(--mist);
  padding: 16px 32px;
  position: relative;
  letter-spacing: 0.06em;
  font-weight: 600;
}
.view-stats {
  display: flex;
  flex-direction: column;
  gap: 64px;
}
.view-stats span {
  display: block;
}
.stat-num {
  font-size: var(--L);
  font-weight: 600;
  line-height: 104px;
  color: var(--deep);
  letter-spacing: -0.04em;
}
.stat-label,
.caption {
  color: var(--mute);
  margin-top: 16px;
}
.caption {
  line-height: 40px;
}
.insight-layout {
  display: grid;
  grid-template-columns: 992px 1fr;
  gap: 96px;
  align-items: center;
  height: 100%;
}
.insight-figure {
  width: 992px;
}
.slope {
  width: 992px;
  height: 558px;
  display: block;
}
.slope text {
  font-family: inherit;
  font-size: var(--S);
  font-weight: 600;
  fill: currentColor;
}
.mainline {
  color: var(--teal);
}
.mutedline {
  color: var(--mute);
}
.accentline {
  color: var(--accent);
}
.insight-text p {
  white-space: pre-line;
  line-height: 48px;
  text-wrap: pretty;
}
.callout {
  margin-top: 48px;
  font-size: var(--M);
  line-height: 48px;
  color: var(--teal);
  font-weight: 650;
}
.insight-figure .imgshell {
  height: 440px;
}
.insight-figure .imgblank {
  width: min(100%, calc(440px * var(--ar)));
}
.organisation {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.root-team {
  align-self: center;
  text-align: center;
  margin-bottom: 24px;
}
.root-team span {
  display: block;
  line-height: 48px;
}
.root-team .strong {
  font-size: var(--L);
  line-height: 80px;
}
.organisation svg {
  width: 1728px;
  height: 160px;
}
.teams {
  display: flex;
  justify-content: space-around;
}
.team {
  width: 20%;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  padding: 24px 8px;
}
.team-name {
  font-weight: 600;
  color: var(--deep);
  font-size: var(--M);
  line-height: 48px;
}
.team-count {
  font-size: var(--L);
  color: var(--teal);
  font-weight: 600;
  line-height: 72px;
}
.team-work {
  color: var(--mute);
  line-height: 40px;
  text-wrap: balance;
}
.flows {
  gap: 96px;
}
.stages {
  display: flex;
}
.step {
  flex: 1;
}
.step-year {
  font-size: var(--L);
  line-height: 80px;
  color: var(--teal);
  font-weight: 600;
}
.step-track {
  height: 3px;
  background: var(--rule);
  margin: 48px 0;
  position: relative;
}
.step-track:before {
  display: block;
  content: '';
  position: absolute;
  left: 0;
  top: -10px;
  height: 24px;
  width: 24px;
  background: var(--teal);
  clip-path: polygon(30% 0, 100% 0, 100% 100%, 0 100%, 0 30%);
}
.step:last-child .step-year {
  color: var(--accent);
}
.step:last-child .step-track:before {
  background: var(--accent);
}
.step:last-child .step-track {
  background: none;
}
.step h2 {
  margin-bottom: 16px;
}
.step p {
  margin-right: 56px;
  line-height: 40px;
  text-wrap: pretty;
}
.flows .verdict-strip {
  color: var(--deep);
}
.actionboard {
  display: flex;
  flex-direction: column;
  height: 100%;
  gap: 40px;
  justify-content: center;
}
.action-lead {
  color: var(--teal);
  font-weight: 500;
}
.actionrow {
  display: grid;
  grid-template-columns: 304px 728px 1fr;
  gap: 64px;
  align-items: center;
  min-height: 136px;
  border-bottom: 2px solid var(--rule);
  line-height: 40px;
  text-wrap: pretty;
}
.actionrow:last-child {
  border: 0;
}
.akey {
  font-size: var(--M);
  color: var(--deep);
  font-weight: 600;
}
.acheck {
  color: var(--teal);
  font-weight: 550;
}
.composed {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 64px;
  height: 100%;
}
.component {
  display: grid;
  grid-template-columns: 328px 1fr;
  line-height: 48px;
  align-items: baseline;
}
.component span:first-child {
  font-weight: 600;
  color: var(--teal);
}
.component span + span {
  font-size: var(--M);
}
.component.value span + span {
  font-size: var(--L);
  font-weight: 650;
  line-height: 72px;
}
.component.words span + span {
  color: var(--accent);
}
.quotation {
  position: absolute;
  top: 224px;
  left: 176px;
  width: 1520px;
}
.quotation .kicker,
.tagline {
  color: var(--accent);
}
.quotation blockquote {
  font-size: var(--L);
  line-height: 1.4;
  letter-spacing: -0.025em;
  color: var(--deep);
  font-weight: 600;
  max-width: 1320px;
  margin: 56px 0;
  text-wrap: balance;
}
.quote-detail {
  font-size: var(--M);
  line-height: 56px;
}
.tagline {
  margin-top: 80px;
  font-weight: 600;
}
.closing {
  --L: 64px;
  --M: 32px;
}
.endtext {
  position: absolute;
  top: 152px;
  left: 96px;
  width: 1008px;
}
.outlook {
  margin: 96px 0;
}
.outlook p {
  margin-top: 40px;
  font-size: var(--M);
  line-height: 48px;
  color: var(--ice);
}
.endtext > div:last-child {
  color: var(--hot);
}
.closing .engineering {
  width: 752px;
  right: 56px;
}
:root {
  --night: #031718;
  --hot: #ffab65;
  --accent: #a4380d;
}
.scene {
  height: 1080px;
  width: 1320px;
  position: absolute;
  right: 0;
  top: 0;
}
.night .content {
  isolation: isolate;
  background: radial-gradient(ellipse at 75% 120%, #0b403d 0, transparent 54%), #031718;
}
.night .content:after {
  content: '';
  position: absolute;
  inset: 0;
  background:
    linear-gradient(90deg, #031718 0%, #031718 28%, rgba(3, 23, 24, 0.88) 39%, transparent 63%),
    linear-gradient(
      0deg,
      rgba(2, 17, 18, 0.98) 0,
      rgba(2, 17, 18, 0.04) 26%,
      transparent 74%,
      rgba(2, 17, 18, 0.32) 100%
    );
  pointer-events: none;
  z-index: -1;
}
.night .scene {
  z-index: -2;
}
.night .front {
  top: 280px;
}
.front .subtitle {
  line-height: 64px;
}
.section-inner .lead {
  max-width: 756px;
  text-wrap: balance;
}
.section-inner .stat {
  max-width: 820px;
  margin-top: 104px;
}
.night .scene-hall {
  right: -72px;
}
.night .scene-probe {
  right: -56px;
}
.quotation {
  left: 120px;
  top: 160px;
  width: 1200px;
}
.quotation blockquote {
  color: var(--paper);
  width: 904px;
  text-wrap: balance;
  margin: 72px 0 40px;
}
.quotation .kicker,
.quotation .tagline {
  color: var(--hot);
}
.quotation .quote-detail {
  width: 880px;
  line-height: 56px;
  color: var(--ice);
  text-wrap: balance;
}
.quote-page .scene {
  opacity: 0.52;
  right: -120px;
}
.closing .scene {
  right: -168px;
}
@media screen {
  .counting {
    overflow: hidden;
    height: 1.18em;
    width: 100%;
  }
  .odometer,
  .odometer span {
    display: block;
  }
  .odometer span {
    height: 1.18em;
  }
}
.cover .scene {
  right: -96px;
}
.section-divider .scene-wafer {
  right: -96px;
}
.year-main {
  width: 100%;
}
.year-main.graphical {
  display: grid;
  grid-template-columns: 660px minmax(0, 1fr);
  gap: 64px;
  align-items: center;
}
.trend {
  width: 660px;
  height: 556px;
  display: block;
  color: var(--deep);
  overflow: visible;
}
.trend text,
.plant text,
.mix text {
  font:
    550 var(--S) 'PingFang SC',
    'Microsoft YaHei',
    'Noto Sans SC',
    sans-serif;
  fill: currentColor;
}
.trend .metric-name,
.trend .chart-number,
.trend .highlight-number {
  font-size: var(--M);
  font-weight: 650;
}
.trend .highlight-number {
  fill: var(--accent);
}
.graph-grid {
  stroke: var(--rule);
}
.trend .future-line {
  color: var(--accent);
}
.trend .actual-line {
  color: var(--teal);
}
.graphical .compare :is(th, td) {
  padding: 0 12px;
  font-size: var(--S);
}
.graphical .compare:not(.c7) tbody td {
  font-size: var(--M);
}
.graphical .compare.c7 :is(th, td) {
  padding: 0 8px;
}
.graphical .compare.c7 thead th {
  white-space: normal;
  line-height: 32px;
}
.graphical .compare.c7 thead th:nth-child(1) {
  min-width: 168px;
}
.graphical .compare.c7 thead th:last-child {
  min-width: 144px;
}
.years {
  gap: 48px;
}
.year-main.graphical + .verdict-strip {
  max-width: 1680px;
  text-wrap: balance;
}
.kpi-page.night,
.kpi-hero.night,
.chart-insight.night {
  background: radial-gradient(ellipse at 18% 69%, #0c4643, transparent 53%), var(--night);
}
.kpi-page.night .content,
.kpi-hero.night .content,
.chart-insight.night .content {
  background: none;
}
.kpi-page .content:after,
.kpi-hero .content:after,
.chart-insight .content:after {
  display: none;
}
.night :is(.kval, .hero-label, .hero-value) {
  color: var(--paper);
}
.night :is(.hero-sub, .kextra) {
  color: var(--ice);
}
.night .krow {
  border-color: #2b524f;
}
.night .verdict {
  color: #a6e9d5;
}
.night .verdict:is(.warn, .gap) {
  color: var(--hot);
}
.dial {
  width: 640px;
  height: 620px;
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: -1;
}
.has-dial .main-kpi {
  width: 640px;
  height: 620px;
  position: relative;
  align-items: center;
  justify-content: center;
  padding-top: 56px;
}
.has-dial .hero-label {
  font-size: var(--S);
  line-height: 40px;
}
.has-dial .hero-sub {
  max-width: 440px;
  text-wrap: balance;
  text-align: center;
  margin-bottom: 24px;
}
.has-dial .hero-value {
  margin: 8px 0;
}
.kpi-hero .has-dial {
  grid-template-columns: 640px 1fr;
}
.mix {
  width: 784px;
  margin-top: 56px;
  color: var(--ice);
}
.chart-insight.night .slope {
  color: var(--ice);
}
.night .slope .mainline {
  color: #98f0d5;
}
.night .slope .mutedline {
  color: #e6faf5;
}
.night .slope .accentline,
.night .callout {
  color: var(--hot);
}
.night .slope > path {
  stroke: #417875;
}
.slope text {
  font-variant-numeric: tabular-nums;
}
.plant-space {
  position: relative;
  aspect-ratio: 21/9;
  background: #edf5f1;
}
.plant {
  width: 100%;
  height: 100%;
  display: block;
  color: var(--deep);
}
.imgstamp {
  position: absolute;
  left: 24px;
  top: 24px;
  line-height: 32px;
  color: var(--mute);
}
.plant text.station {
  font-size: var(--M);
}
.chart-insight:not(.night) {
  --M: 36px;
}
.timecol {
  position: relative;
}
.timecol .spine {
  position: absolute;
  top: 32px;
  bottom: 96px;
  left: 144px;
  background: var(--rule);
  width: 2px;
}
.airy .timecol .spine {
  bottom: 136px;
}
.event:before {
  display: none;
}
.timecol:empty .spine {
  display: none;
}
.section-divider:has(.brief) .section-inner {
  width: 1096px;
  top: 80px;
}
.section-divider:has(.brief) {
  --L: 72px;
  --M: 36px;
}
.section-divider:has(.brief) h1 {
  margin: 32px 0 24px;
  line-height: 96px;
}
.section-divider:has(.brief) .lead {
  max-width: 1008px;
  line-height: 56px;
  text-wrap: pretty;
}
.section-divider:has(.brief) .stat {
  margin: 48px 0 32px;
  font-weight: 600;
  max-width: 1064px;
}
.section-divider:has(.brief) .scene,
.closing:has(.targets) .scene {
  right: -304px;
}
.section-divider:has(.brief) .content:after,
.closing:has(.targets) .content:after,
.quote-page .content:after {
  background:
    linear-gradient(90deg, #031718 0%, #031718 43%, rgba(3, 23, 24, 0.9) 58%, transparent 77%),
    linear-gradient(0deg, #031718 0%, transparent 28%);
}
.outline {
  font-size: var(--S);
  line-height: 32px;
  width: 100%;
  border-spacing: 0;
  text-align: left;
  border-collapse: collapse;
}
.outline td,
.outline th {
  height: 80px;
  padding: 8px 24px 8px 0;
  border-bottom: 1px solid #426360;
  font-weight: 450;
}
.outline tr :last-child {
  padding-right: 0;
}
.outline thead th {
  color: var(--ice);
  height: 56px;
  font-weight: 500;
}
.outline tbody th {
  color: var(--paper);
  font-weight: 600;
  white-space: nowrap;
}
.outline tbody td {
  color: #e2f6f1;
}
.outline tbody tr:last-child > * {
  border: 0;
}
.brief tbody th {
  min-width: 168px;
}
.closing:has(.targets) .endtext {
  width: 1216px;
  top: 136px;
}
.targets {
  margin: 88px 0 72px;
}
.targets th,
.targets td {
  height: 104px;
}
.targets td:nth-child(3) {
  color: var(--hot);
  font-weight: 600;
}
.view:has(.bench) {
  grid-template-columns: 1264px 1fr;
}
.view:has(.bench) .plant-space {
  width: 1120px;
}
.view:has(.bench) .caption {
  margin-top: 8px;
}
.bench {
  margin-top: 24px;
  width: 1120px;
}
.bench :is(th, td),
.bench thead th {
  height: 56px !important;
  border-color: var(--rule);
  color: var(--deep) !important;
}
.bench tr :not(:first-child) {
  text-align: right;
}
.bench tbody tr > :nth-child(4) {
  font-weight: 650;
}
.rail {
  display: flex;
  align-items: center;
  gap: 72px;
}
.rail > div {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 200px;
  flex: 1;
  color: var(--mute);
}
.rail-value {
  color: var(--teal);
  font-size: var(--M);
  line-height: 48px;
  font-weight: 650;
}
.flows:has(.rail) {
  gap: 64px;
}
.flows .rail {
  margin-bottom: 16px;
  width: 84%;
}
.quotation .rail {
  margin-top: 72px;
  width: 920px;
  gap: 48px;
}
.quotation .rail > div {
  color: var(--ice);
}
.quotation .rail-value {
  color: var(--hot);
}
.actionrows.owners .actionrow {
  grid-template-columns: 256px 536px 472px 1fr;
  gap: 48px;
  min-height: 136px;
}
.actionrows.owners .aheader {
  min-height: 64px;
  border-color: var(--deep);
  font-weight: 600;
  color: var(--deep);
}
.areview {
  color: var(--mute);
}
@media screen {
  :is(
    .matrix tbody tr,
    .outline tbody tr,
    .slope g,
    .mile,
    .actionrow:not(.aheader),
    .krow,
    .team,
    .step,
    .quads section,
    .hlcol > div
  ) {
    cursor: pointer;
  }
  .matrix tbody tr:hover > *,
  .matrix tbody tr.chosen > *,
  .sheet:not(.night) .outline tbody tr.chosen > * {
    background: #d8eee7;
  }
  .matrix tbody tr.chosen > :first-child,
  .outline tbody tr.chosen > :first-child {
    box-shadow: inset 6px 0 0 var(--accent);
  }
  .night .outline tr.chosen,
  .night .krow.chosen,
  .night .outline tbody tr:hover,
  .night .krow:hover {
    background: #1b4948;
  }
  .night .outline tr.chosen > :first-child {
    box-shadow: inset 6px 0 0 var(--hot);
    padding-left: 16px;
  }
  .slope .muted-series path,
  .slope .muted-series circle {
    opacity: 0.22;
  }
  .sheet .slope .chosen [data-stroke] {
    stroke-width: 9px;
  }
  :is(.step, .team, .actionrow, .quads section, .hlcol > div, .mile).chosen {
    background: var(--pale);
    outline: 8px solid var(--pale);
  }
}
.multi-figure {
  display: grid;
  align-items: center;
  justify-items: stretch;
  width: 100%;
  height: 736px;
  gap: 24px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: 1fr 1fr;
}
.multi-figure figure {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 12px;
  text-align: center;
  min-width: 0;
}
.multi-figure.amount-1,
.multi-figure.amount-2 {
  grid-template-rows: 1fr;
}
.multi-figure.amount-1 {
  grid-template-columns: 1fr;
}
.multi-figure.amount-3 figure:first-child {
  grid-column: 1/-1;
}
.evidence-well {
  width: min(100%, calc(268px * var(--ar)));
  aspect-ratio: var(--ar);
  background: var(--mist);
  margin: auto;
  display: grid;
  place-items: center;
  position: relative;
}
.multi-figure.amount-1 .evidence-well,
.multi-figure.amount-2 .evidence-well {
  width: min(100%, calc(586px * var(--ar)));
}
.evidence-well .skeleton {
  color: var(--mute);
  padding: 8px 16px;
}
.evidence-well img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.evidence-well.bound .skeleton {
  visibility: hidden;
}
.multi-figure figcaption {
  line-height: 32px;
  color: var(--ink);
  text-wrap: balance;
}
.view .single-photo {
  width: min(100%, calc(635px * var(--ar)));
  margin-inline: 0;
}
.view:has(.bench) .single-photo {
  width: min(100%, calc(478px * var(--ar)));
}
/* 放大讲解只占据当前画面。缩略图与印刷保留原始表格。 */
.loupe.sheet {
  position: absolute;
  inset: 0;
  z-index: 6;
  --S: 24px;
  --M: 36px;
  --L: 68px;
  background: radial-gradient(ellipse at 68% 32%, #0d3837, transparent 64%), #051e20;
  line-height: 32px;
  --lp-light: #9fe5d9;
}
.lp-heading,
.lp-focus,
.lp-context {
  position: absolute;
  left: 96px;
  right: 96px;
}
.lp-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  top: 56px;
  height: 56px;
  color: var(--ice);
}
.lp-source {
  font-size: var(--M);
  line-height: 52px;
  color: var(--paper);
  font-weight: 600;
}
.lp-focus {
  top: 136px;
  height: 544px;
  display: grid;
  grid-template-columns: 536px 1104px;
  gap: 88px;
  align-items: center;
}
.lp-details {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  text-wrap: balance;
  min-width: 0;
}
.lp-item,
.lp-stat {
  font-size: var(--L);
  line-height: 1.2;
  letter-spacing: -0.015em;
  font-weight: 620;
  overflow-wrap: anywhere;
  max-width: 100%;
}
.lp-item {
  margin-top: 16px;
}
.lp-basis {
  color: var(--ice);
  margin-top: 56px;
}
.lp-stat {
  color: var(--hot);
  margin-top: 12px;
}
.lp-details .small-key {
  font-size: var(--M);
  line-height: 44px;
  letter-spacing: 0;
}
.lp-note {
  margin-top: 32px;
  line-height: 40px;
  color: var(--ice);
}
.lp-figure {
  height: 544px;
  display: grid;
  align-items: center;
}
.lp-figure svg {
  width: 100%;
  height: 544px;
}
.lp-figure text {
  fill: #ebf7f1;
}
.lp-figure .lp-axis,
.lp-axis {
  color: var(--ice);
  fill: var(--ice);
}
.lp-grid {
  stroke: #40706a;
  stroke-width: 1.5;
  stroke-dasharray: 4 8;
}
.lp-mid {
  stroke: #aac4bc;
  stroke-width: 2;
}
.lp-figure .lp-big {
  font-size: var(--M);
  font-weight: 570;
}
.lp-figure .lp-hot {
  fill: var(--hot);
}
.lp-figure .lp-mint {
  fill: var(--lp-light);
}
.lp-record {
  display: grid;
  grid-template-columns: 1fr;
  grid-auto-rows: minmax(64px, auto);
  line-height: 48px;
  align-content: center;
}
.lp-record > div {
  display: grid;
  grid-template-columns: 288px 1fr;
  align-items: center;
  border-bottom: 1px solid #39625e;
  gap: 32px;
  color: var(--ice);
}
.lp-record > div:last-child {
  border: none;
}
.lp-entry {
  color: var(--paper);
  font-size: var(--M);
  font-weight: 550;
  overflow-wrap: anywhere;
}
.lp-context {
  top: 732px;
}
.lp-table {
  width: 100%;
  border-spacing: 0;
  font-size: var(--S);
  text-align: left;
  white-space: nowrap;
  color: var(--ice);
}
.lp-table :is(td, th) {
  padding: 0 12px;
  height: 52px;
  line-height: 32px;
  border-bottom: 1px solid #32514d;
  font-weight: 450;
}
.lp-table th {
  color: var(--lp-light);
  font-weight: 550;
}
.lp-table .lp-selected {
  background: #164943;
  color: var(--paper);
}
.lp-table .lp-selected td:first-child {
  box-shadow: inset 5px 0 0 var(--hot);
  color: var(--hot);
  font-weight: 600;
}
.lp-table tbody tr {
  cursor: pointer;
}
.lp-table tbody tr:hover {
  background: #20514d;
}
.loupe footer button {
  font-weight: 600;
  color: var(--paper);
  min-height: 48px;
}
.loupe footer button:hover {
  color: var(--hot);
}
.loupe footer button:disabled {
  opacity: 0.55;
}
.loupe footer {
  bottom: 32px;
}
.loupe footer > div {
  gap: 48px;
}
@media print {
  .loupe.sheet {
    display: none !important;
  }
}
.mini .loupe.sheet {
  display: none;
}
`;
  // Standalone use requires a normal browser document. No fetch, build service or package is needed.
  // Display actual data with mount(el, pages[i], {pages, plate: 0}). The plate index is zero-based.
  let dedicatedProbe = null,
    serial = 0;
  // Hidden slides and live previews can coexist. Each SVG must resolve its own paint servers.
  function isolate(root) {
    const scope = 'deckfx' + ++serial + '-';
    for (const el of $$('svg [id]', root)) el.id = scope + el.id;
    for (const el of $$('svg [fill],svg [stroke],svg [clip-path]', root))
      for (const key of ['fill', 'stroke', 'clip-path']) {
        const value = el.getAttribute(key);
        if (value?.startsWith('url(#')) el.setAttribute(key, value.replace('url(#', 'url(#' + scope));
      }
  }

  function ensureTools() {
    if (!document.querySelector('style[data-deckfx]')) {
      const style = document.createElement('style');
      style.dataset.deckfx = 'core';
      style.textContent = css;
      document.head.append(style);
    }
    if (!dedicatedProbe || !dedicatedProbe.isConnected) {
      dedicatedProbe = document.createElement('div');
      dedicatedProbe.setAttribute('aria-hidden', 'true');
      dedicatedProbe.style.cssText =
        'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;contain:strict;height:1080px;width:1920px;overflow:hidden';
      document.body.append(dedicatedProbe);
    }
    return dedicatedProbe;
  }
  // 纯数据检查不依赖 DOM。可由无浏览器的内网模型先运行，版面检查仍须使用 check。
  function lint(data) {
    if (!Array.isArray(data) || !data.length) return [problem('pages', '包络', '空清单', '提供至少一页')];
    return data.flatMap((p, i) => validate(p, i, data.length));
  }
  function check(data) {
    if (!Array.isArray(data) || data.length < 1) throw new TypeError('请传入非空页面数组');
    return assess(data, ensureTools()).report;
  }
  const installed = new WeakMap();
  function mount(host, page, options = {}) {
    if (!(host instanceof Element)) throw new TypeError('第一个参数必须是页面容器');
    const sandbox = ensureTools(),
      n = page?.pageNo;
    const data = options.pages || [page];
    const errors = validate(
      page,
      Number(n) - 1,
      options.pages ? options.pages.length : Math.max(+n || 1, 1)
    );
    if (errors.length) return { ok: false, issues: errors };
    const items = plates(page);
    let index = Math.max(0, Math.min(items.length - 1, Number(options.plate) || 0));
    let html = items.map((it, j) => sheet(page, data, it, j, items.length));
    sandbox.innerHTML = html.join('');
    try {
      for (const el of sandbox.children) errors.push(...inspectSheet(el, n).errors);
    } finally {
      sandbox.replaceChildren();
    }
    if (errors.length) return { ok: false, issues: errors };
    installed.get(host)?.destroy();
    let root;
    const fit = () => {
      const scale = host.clientWidth / 1920;
      if (root && scale > 0) root.style.transform = 'scale(' + scale + ')';
    };
    const resizeObserver = new ResizeObserver(fit);
    const paint = () => {
      stopFX();
      host.innerHTML = html[index];
      root = host.firstElementChild;
      isolate(root);
      root.style.cssText = 'position:absolute;top:0;left:0;transform-origin:top left';
      if (options.images) bindImages(root, options.images);
      fit();
      if (!options.still) play(root);
    };
    const inline = host.getAttribute('style');
    host.style.position = 'relative';
    host.style.aspectRatio = '16/9';
    host.style.overflow = 'hidden';
    const dispose = wire(host, () => page);
    const onClick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.move) {
        index = Math.max(0, Math.min(items.length - 1, index + Number(b.dataset.move)));
        paint();
      }
      if (b.dataset.go && typeof options.onPage === 'function') options.onPage(Number(b.dataset.go));
    };
    host.addEventListener('click', onClick);
    resizeObserver.observe(host);
    paint();
    const api = {
      ok: true,
      issues: [],
      get element() {
        return root;
      },
      get lens() {
        return lensRows.get(root);
      },
      zoom: (index, style) => openLens(root, page, index, style, options.still),
      closeZoom: () => releaseLens(root),
      play: () => play(lensRows.get(root)?.layer || root),
      pause,
      resume,
      speed,
      seek,
      stop: stopFX,
      destroy() {
        stopFX();
        resizeObserver.disconnect();
        dispose();
        host.removeEventListener('click', onClick);
        host.replaceChildren();
        if (inline === null) host.removeAttribute('style');
        else host.setAttribute('style', inline);
        installed.delete(host);
      },
    };
    installed.set(host, api);
    return api;
  }
  return Object.freeze({
    openLens,
    releaseLens,
    lensFor: (root) => lensRows.get(root),
    asManuscript,
    lint,
    makeScore,
    direct,
    tracePaths,
    mount,
    bindImages,
    play,
    stop: stopFX,
    pause,
    resume,
    seek,
    speed,
    check,
    wire,
    rules,
    css,
    examples: demoList,
    get motions() {
      return animations;
    },
    get limited() {
      return performanceMode;
    },
    code: (name) => (Object.hasOwn(sourceMap, name) ? sourceMap[name].toString() : ''),
    // Low-level adapters are for the supplied player. Use the documented calls for new integrations.
    engine: {
      isolate,
      $,
      $$,
      enc,
      P,
      pad,
      provenance,
      coreSet,
      detailed,
      MAXFX,
      BEAT,
      DUR,
      EASE,
      layoutNames,
      usage,
      specs,
      plates,
      assess,
      validate,
      readable,
      sheet,
      scene,
      slot,
      trend,
      chartData,
      lineChart,
      composition,
      stopFX,
      play,
      reduced,
      inspectSheet,
      clearFocus,
    },
  });
})();
if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.DeckFX;
