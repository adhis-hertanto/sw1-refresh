/* @ds-bundle: {"format":4,"namespace":"SW1","components":[{"name":"Logo"},{"name":"Button"},{"name":"TextField"},{"name":"Container"},{"name":"Header"},{"name":"Hero"},{"name":"Card"},{"name":"PatternField"},{"name":"Section"},{"name":"Footer"}]} */
(function () {
  var React = window.React;
  var h = React.createElement;

  function cx() {
    return Array.prototype.filter.call(arguments, Boolean).join(' ');
  }

  /* ---------- Logo: master artwork paths, copied from the supplied SVG files ---------- */
  var FRAME = 'M103.56 9.29V103.56H9.29V9.29H103.56ZM112.85 0H0V112.85H112.85V0Z';
  var LETTERS = [
    'M57.4599 20.14C57.3499 19.39 56.7299 18.1 54.7599 18.1C53.4099 18.1 52.5399 18.95 52.5399 19.84C52.5399 20.62 53.0199 21.19 54.1399 21.4L56.3199 21.81C59.4099 22.38 61.0199 24.38 61.0199 26.69C61.0199 29.23 58.8899 31.82 55.0199 31.82C50.5299 31.82 48.5999 28.91 48.3799 26.62L51.6999 25.82C51.8399 27.31 52.8399 28.62 55.0699 28.62C56.4899 28.62 57.3599 27.93 57.3599 26.92C57.3599 26.1 56.6999 25.5 55.6199 25.29L53.3999 24.88C50.6499 24.35 48.9799 22.52 48.9799 20.11C48.9799 17.04 51.6899 14.89 54.7999 14.89C58.8499 14.89 60.3899 17.32 60.7299 19.22L57.4799 20.14H57.4599Z',
    'M82.4699 15.24H86.1799L81.7599 31.49H78.0199L74.5599 20.72L71.0799 31.49H67.2799L62.8599 15.24H66.7099L69.3899 25.64L72.7599 15.24H76.4699L79.8399 25.67L82.4699 15.24Z',
    'M92.5499 31.49V21.08H88.6299V18.16C91.0899 18.13 92.8299 16.74 93.1099 15.07H96.7299V31.49H92.5499Z'
  ];
  var LOGO_INK = {
    primary: { frame: '#E12927', letters: '#181818' },
    dark: { frame: '#181818', letters: '#181818' },
    light: { frame: '#FFFFFF', letters: '#FFFFFF' }
  };

  function Logo(p) {
    var ink = LOGO_INK[p.variant || 'primary'] || LOGO_INK.primary;
    var size = Math.max(40, p.height || 56); /* 1 cm minimum for the logo alone */
    return h('svg', {
      className: cx('sw1-logo', p.className),
      width: size, height: size, viewBox: '0 0 113 113', role: 'img', 'aria-label': p.title || 'SW1'
    },
      h('path', { d: FRAME, fill: ink.frame }),
      LETTERS.map(function (d, i) { return h('path', { key: i, d: d, fill: ink.letters }); })
    );
  }

  /* ---------- Button ---------- */
  function Button(p) {
    var cls = cx('sw1-btn', 'sw1-btn--' + (p.variant || 'primary'), 'sw1-btn--' + (p.size || 'md'), p.className);
    var arrow = p.arrow ? h('span', { className: 'sw1-btn__arrow', 'aria-hidden': 'true' }, '→') : null;
    if (p.href && !p.disabled) {
      return h('a', { className: cls, href: p.href, onClick: p.onClick }, p.children, arrow);
    }
    return h('button', { className: cls, type: p.type || 'button', disabled: p.disabled, onClick: p.onClick }, p.children, arrow);
  }

  /* ---------- TextField ---------- */
  function TextField(p) {
    var auto = React.useId();
    var id = p.id || ('sw1-' + auto.replace(/:/g, ''));
    var msgId = id + '-msg';
    var control = h(p.multiline ? 'textarea' : 'input', {
      id: id, name: p.name, type: p.multiline ? undefined : (p.type || 'text'),
      className: cx('sw1-field__control', p.multiline && 'sw1-field__control--multi'),
      value: p.value, defaultValue: p.defaultValue, placeholder: p.placeholder,
      required: p.required, disabled: p.disabled, onChange: p.onChange,
      rows: p.multiline ? (p.rows || 4) : undefined,
      'aria-invalid': p.error ? 'true' : undefined,
      'aria-describedby': (p.error || p.hint) ? msgId : undefined
    });
    return h('div', { className: cx('sw1-field', p.error && 'sw1-field--error', p.className) },
      h('label', { className: 'sw1-field__label', htmlFor: id }, p.label, p.required ? h('span', { className: 'sw1-field__req' }, ' (required)') : null),
      control,
      p.error ? h('p', { id: msgId, className: 'sw1-field__msg sw1-field__msg--error' }, 'Error: ' + p.error)
        : (p.hint ? h('p', { id: msgId, className: 'sw1-field__msg' }, p.hint) : null)
    );
  }

  /* ---------- Container ---------- */
  function Container(p) {
    return h('div', { className: cx('sw1-container', p.className) }, p.children);
  }

  /* ---------- Header ---------- */
  function Header(p) {
    var links = p.links || [];
    return h('header', { className: 'sw1-header' },
      h('div', { className: 'sw1-container sw1-header__inner' },
        h('a', { className: 'sw1-header__brand', href: p.homeHref || '/', 'aria-label': 'SW1 Solutions home' },
          h(Logo, { variant: p.logoVariant || 'primary', height: 48 })),
        h('nav', { className: 'sw1-header__nav', 'aria-label': 'Primary' },
          links.map(function (l) {
            return h('a', { key: l.href + l.label, href: l.href, className: cx('sw1-header__link', l.current && 'is-current'), 'aria-current': l.current ? 'page' : undefined }, l.label);
          })),
        p.cta ? h(Button, { href: p.cta.href, size: 'sm' }, p.cta.label) : null
      )
    );
  }

  /* ---------- PatternField: Pattern Set 1 (geometrical) on a module grid ---------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function PatternField(p) {
    var cols = p.cols || 6, rows = p.rows || 4, cell = p.cell || 48;
    var seed = p.seed == null ? 1 : p.seed, tone = p.tone || 'red', density = p.density == null ? 0.75 : p.density;
    var rand = rng(seed), kids = [];
    var k = cell / 48; /* shapes are drawn on a 48 module and scaled */
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        if (rand() > density) { continue; }
        var kind = Math.floor(rand() * 4);
        var cls = tone === 'ink' ? 'sw1-pat--ink' : (tone === 'mixed' ? (rand() > 0.5 ? 'sw1-pat--red' : 'sw1-pat--ink') : 'sw1-pat--red');
        var x = c * cell, y = r * cell, key = r + '-' + c, shape;
        if (kind === 0) { shape = h('circle', { key: key, className: cls, cx: x + 24 * k, cy: y + 24 * k, r: 16 * k }); }
        else if (kind === 1) { shape = h('rect', { key: key, className: cls, x: x + 8 * k, y: y + 8 * k, width: 32 * k, height: 32 * k }); }
        else if (kind === 2) {
          var pts = [[24, 4], [44, 24], [24, 44], [4, 24]].map(function (q) { return (x + q[0] * k) + ',' + (y + q[1] * k); }).join(' ');
          shape = h('polygon', { key: key, className: cls, points: pts });
        } else {
          shape = h('path', { key: key, className: cls, d: 'M' + (x + 8 * k) + ',' + (y + 40 * k) + ' L' + (x + 8 * k) + ',' + (y + 8 * k) + ' A' + (32 * k) + ' ' + (32 * k) + ' 0 0 1 ' + (x + 40 * k) + ',' + (y + 40 * k) + ' Z' });
        }
        kids.push(shape);
      }
    }
    return h('svg', {
      className: cx('sw1-pattern', p.className), width: cols * cell, height: rows * cell,
      viewBox: '0 0 ' + (cols * cell) + ' ' + (rows * cell), 'aria-hidden': 'true', focusable: 'false'
    }, kids);
  }

  /* ---------- Hero ---------- */
  function Hero(p) {
    return h('section', { className: 'sw1-hero' },
      h('div', { className: 'sw1-container sw1-hero__inner' },
        h('div', { className: 'sw1-hero__copy' },
          p.eyebrow ? h('p', { className: 'sw1-eyebrow eyebrow' }, p.eyebrow) : null,
          h('h1', { className: 'sw1-hero__title display' }, p.title),
          p.lede ? h('p', { className: 'sw1-hero__lede body' }, p.lede) : null,
          p.actions ? h('div', { className: 'sw1-hero__actions' }, p.actions) : null),
        p.aside ? h('div', { className: 'sw1-hero__aside' }, p.aside) : null
      )
    );
  }

  /* ---------- Card ---------- */
  function Card(p) {
    var variant = p.variant || 'outline';
    var inner = [
      p.eyebrow ? h('p', { key: 'e', className: 'sw1-eyebrow eyebrow' }, p.eyebrow) : null,
      p.title ? h('h3', { key: 't', className: 'sw1-card__title title' }, p.title) : null,
      p.children ? h('div', { key: 'c', className: 'sw1-card__body body-sm' }, p.children) : null,
      p.footer ? h('div', { key: 'f', className: 'sw1-card__footer' }, p.footer) : null
    ];
    return h(p.href ? 'a' : 'div', { className: cx('sw1-card', 'sw1-card--' + variant, p.href && 'sw1-card--link', p.className), href: p.href }, inner);
  }

  /* ---------- Section ---------- */
  function Section(p) {
    return h('section', { id: p.id, className: cx('sw1-section', 'sw1-section--' + (p.tone || 'surface'), p.className) },
      h('div', { className: 'sw1-container' },
        (p.eyebrow || p.title) ? h('div', { className: 'sw1-section__head' },
          p.eyebrow ? h('p', { className: 'sw1-eyebrow eyebrow' }, p.eyebrow) : null,
          p.title ? h('h2', { className: 'sw1-section__title headline-lg' }, p.title) : null) : null,
        p.children)
    );
  }

  /* ---------- Footer ---------- */
  function Footer(p) {
    var cols = p.columns || [];
    return h('footer', { className: 'sw1-footer' },
      h('div', { className: 'sw1-container' },
        h('div', { className: 'sw1-footer__top' },
          h('div', { className: 'sw1-footer__brand' },
            h(Logo, { variant: 'light', height: 64 }),
            p.address ? h('address', { className: 'sw1-footer__address body-sm' }, p.address.map(function (line, i) { return h('span', { key: i }, line); })) : null),
          h('div', { className: 'sw1-footer__cols' },
            cols.map(function (col) {
              return h('nav', { key: col.title, 'aria-label': col.title, className: 'sw1-footer__col' },
                h('p', { className: 'sw1-footer__title eyebrow' }, col.title),
                h('ul', null, col.links.map(function (l) { return h('li', { key: l.href + l.label }, h('a', { href: l.href }, l.label)); })));
            }))),
        p.legal ? h('p', { className: 'sw1-footer__legal caption' }, p.legal) : null)
    );
  }

  window.SW1 = {
    Logo: Logo, Button: Button, TextField: TextField, Container: Container, Header: Header,
    Hero: Hero, Card: Card, PatternField: PatternField, Section: Section, Footer: Footer
  };
})();
