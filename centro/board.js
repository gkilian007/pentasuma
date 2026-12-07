/* The five small pentagons share the sides of one inverted pentagon. */
(() => {
  "use strict";

  const namespace = "http://www.w3.org/2000/svg";
  const turn = 2 * Math.PI / 5;
  const outerRadius = 82;
  const innerRadius = 19;
  const centerDistance = 2 * outerRadius * Math.cos(Math.PI / 5);
  const pine = "#214d3d";
  const leaf = "#67836e";
  const letters = "ABCDE";

  function node(tag, attributes = {}) {
    const element = document.createElementNS(namespace, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  }

  function polar(radius, angle) {
    return [radius * Math.cos(angle), radius * Math.sin(angle)];
  }

  function pentagon(radius, rotation = -Math.PI / 2) {
    return Array.from({ length: 5 }, (_, i) => polar(radius, rotation + i * turn));
  }

  function polygon(vertices, attributes) {
    const points = vertices.map(point => point.map(n => n.toFixed(2)).join(",")).join(" ");
    return node("polygon", { points, ...attributes });
  }

  function label(value, x, y, size, attributes = {}) {
    const text = node("text", {
      x, y, "text-anchor": "middle", "dominant-baseline": "central",
      "font-size": size, "font-weight": 700, fill: pine,
      "pointer-events": "none", ...attributes
    });
    text.textContent = value;
    return text;
  }

  // Edge A of the inverted center faces up, towards petal A. All five
  // answers keep the same compass position as the flower opens.
  const hubRotation = -Math.PI / 2 - turn / 2;
  const openHubRadius = 146;
  const openPetalRadius = 49;
  const openDistance = (openHubRadius + openPetalRadius) * Math.cos(Math.PI / 5);

  function direction(index) { return -Math.PI / 2 + index * turn; }

  function hubNumberPosition(index, open) {
    return polar(open ? 98 : 43, direction(index));
  }

  function hubEquation(state) {
    const { anchor, partner, total, partnerFound } = state.center;
    const won = state.phase === "won";
    const second = partnerFound || won ? partner : "?";
    const result = won ? total : "?";
    const equation = node("g", {
      role: "img", "data-hub-equation": "",
      "aria-label": anchor + " más " + (second === "?" ? "incógnita" : second) +
        " igual a " + (result === "?" ? "incógnita" : result),
      "pointer-events": "none"
    });
    equation.append(
      label(anchor + " + " + second, 0, -17, 26, { fill: "#fffcee", "font-weight": 760 }),
      label("= " + result, 0, 15, 30, { fill: "#ecf6ad", "font-weight": 780 })
    );
    return equation;
  }

  function bud(solved) {
    const growth = 0.62 + solved.filter(Boolean).length * 0.09;
    const emblem = node("g", { transform: "scale(" + growth + ")", "aria-hidden": "true", "pointer-events": "none" });
    for (let i = 0; i < 5; i++) {
      emblem.append(node("path", {
        d: "M0,-1 Q-9,-10 0,-16 Q9,-10 0,-1Z",
        transform: "rotate(" + i * 72 + ")", fill: solved[i] ? "#92be77" : "#cbd8b8",
        stroke: "#688564", "stroke-width": 1.4
      }));
    }
    emblem.append(node("circle", { r: 3.5, fill: pine }));
    return emblem;
  }

  function bloomOutline() {
    // Animate paint on a separate layer. The five tappable sectors are
    // already at their final positions, even during the very first frame.
    const bloom = node("g", { class: "suma-bloom", "aria-hidden": "true", "pointer-events": "none" });
    const rim = pentagon(openHubRadius - 2, hubRotation);
    bloom.append(
      polygon(rim, { fill: "none", stroke: pine, "stroke-width": 4.8 }),
      polygon(rim, { fill: "none", stroke: "#e7f2b5", "stroke-width": 2 })
    );
    return bloom;
  }

  function hub(state, opening) {
    const open = state.phase !== "play";
    const won = state.phase === "won";
    const count = state.solved.filter(Boolean).length;
    const radius = open ? openHubRadius : outerRadius;
    const outer = pentagon(radius, hubRotation);
    const inner = pentagon(open ? 69 : 24, hubRotation);
    const center = node("g", { "data-hub": "", role: "group", class: opening ? "suma-hub-opening" : "",
      "aria-label": "Centro de la flor, " + count + " de cinco respuestas" });
    center.append(polygon(outer, { fill: "#f3f4e5", stroke: leaf, "stroke-width": 2 }));

    for (let i = 0; i < 5; i++) {
      const filled = state.solved[i];
      const selectable = state.phase === "final";
      const value = state.final[i];
      const sector = selectable
        ? control("Centro, pétalo " + letters[i] + ", " + value, "center-" + i, () => state.onPick(-1, i))
        : node("g", filled ? { role: "img", "aria-label": "Pétalo " + letters[i] + ", " + value } : { "aria-hidden": "true" });
      const next = (i + 1) % 5;
      const isWrong = selectable && state.wrong?.group === -1 && state.wrong.index === i;
      const isHint = selectable && state.hint === value;
      const isTotal = won && value === state.center.total;
      const isUsed = open && (value === state.center.anchor || (state.center.partnerFound && value === state.center.partner));
      let fill = filled ? (isUsed ? "#b9d994" : "#dcebc4") : "#f4f3e7";
      if (isTotal) fill = "#cced89";
      if (isHint) fill = "#e5ef77";
      if (isWrong) fill = "#f5c5a9";
      sector.append(polygon([outer[i], outer[next], inner[next], inner[i]], {
        class: "suma-face", fill, stroke: filled ? "#72946a" : "#c3ceb5", "stroke-width": open ? 2 : 1.2
      }));
      const [x, y] = hubNumberPosition(i, open);
      if (filled) {
        sector.append(label(value, x, y, open ? 31 : 21, {
          "data-hub-number": i, fill: isWrong ? "#863b2c" : "#1d432f", "font-weight": 750
        }));
      } else {
        sector.append(node("circle", { cx: x, cy: y, r: 2.8, fill: "#abbba1", "pointer-events": "none" }));
      }
      center.append(sector);
    }

    center.append(
      polygon(outer, { fill: "none", stroke: open ? pine : leaf, "stroke-width": open ? 3.4 : 1.9, "pointer-events": "none" }),
      polygon(inner, { fill: open ? pine : "#e4ecd5", stroke: open ? "#30553d" : "#98ae86", "stroke-width": 1.7, "pointer-events": "none" }),
      open ? hubEquation(state) : bud(state.solved)
    );
    if (opening) center.append(bloomOutline());
    return center;
  }

  function incomingAnswer(index, state) {
    const [fromX, fromY] = polar(centerDistance, direction(index));
    const [toX, toY] = hubNumberPosition(index, state.phase !== "play");
    const chip = node("g", { class: "suma-flight", "aria-hidden": "true", "pointer-events": "none" });
    chip.style.setProperty("--from-x", fromX + "px");
    chip.style.setProperty("--from-y", fromY + "px");
    chip.style.setProperty("--to-x", toX + "px");
    chip.style.setProperty("--to-y", toY + "px");
    chip.append(node("circle", { r: 17, fill: "#e5f4b7", stroke: pine, "stroke-width": 2 }),
      label(state.final[index], 0, 0, 21));
    return chip;
  }

  function control(labelText, key, activate) {
    const button = node("g", {
      role: "button", "aria-label": labelText, tabindex: "-1",
      class: "suma-choice", "data-board-key": key
    });
    button.addEventListener("click", event => {
      event.stopPropagation();
      activate();
    });
    button.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (!event.repeat) activate();
      }
    });
    return button;
  }

  const rim = pentagon(outerRadius);
  const inset = pentagon(innerRadius);

  function dividedTile(index, state) {
    const selected = index === state.active;
    const tile = node("g");
    const outline = selected ? pine : leaf;
    state.groups[index].forEach((value, j) => {
      const prev = (j + 4) % 5;
      const isHint = selected && value === state.hint;
      const isWrong = state.wrong?.group === index && state.wrong.index === j;
      const faceColor = selected ? ["#d0e6b5", "#dcecc7"] : ["#fbf8eb", "#f7f3e3"];
      const fill = isWrong ? "#f5c5a9" : isHint ? "#e5ef77" : faceColor[j % 2];
      const sector = control("Grupo " + letters[index] + ", " + value, index + "-" + j,
        () => state.onPick(index, j));
      const vertices = [rim[prev], rim[j], inset[j], inset[prev]];
      sector.append(polygon(vertices, {
        class: "suma-face", fill, stroke: selected ? "#759674" : "#9ca78b", "stroke-width": 1.2
      }));
      const [x, y] = polar(48, -Math.PI / 2 + (j - 0.5) * turn);
      sector.append(label(value, x, y + 0.3, 21, {
        fill: isWrong ? "#863b2c" : selected ? "#173f30" : "#344d3d",
        "font-weight": selected ? 750 : 640
      }));
      if (isHint || isWrong) {
        sector.append(node("path", {
          d: "M" + (x - 6) + "," + (y + 13.2) + "h12",
          fill: "none", stroke: isWrong ? "#9f4133" : pine, "stroke-width": 2,
          "stroke-linecap": "round", "pointer-events": "none"
        }));
      }
      tile.append(sector);
    });
    tile.append(polygon(rim, {
      fill: "none", stroke: outline, "stroke-width": selected ? 3.1 : 1.7, "pointer-events": "none"
    }));
    const middle = typeof state.onGroup === "function"
      ? control("Seleccionar grupo " + letters[index], index + "-group", () => state.onGroup(index))
      : node("g");
    middle.append(
      polygon(inset, { class: "suma-face", fill: selected ? pine : "#dce5ce", stroke: outline, "stroke-width": 1.4 }),
      label(letters[index], 0, 0.6, 12, { fill: selected ? "#fffbed" : "#446047", "font-weight": 750 })
    );
    tile.append(middle);
    return tile;
  }

  function resultTile(index, state) {
    const canPick = state.phase === "final";
    const value = state.final[index];
    const isWrong = canPick && state.wrong?.group === -1 && state.wrong.index === index;
    const isHint = canPick && value === state.hint;
    const winner = state.phase === "won" && value === state.winningNumber;
    const resultLabel = winner ? "Respuesta final, " + value : "Grupo " + letters[index] + " resuelto, " + value;
    // The full-size center owns the five keyboard stops. Each matching
    // outer petal remains a pointer shortcut for the same choice.
    const tile = node("g", canPick
      ? { class: "suma-shortcut", "data-board-key": "final-" + index, "aria-hidden": "true" }
      : { role: "img", "aria-label": resultLabel });
    if (canPick) tile.addEventListener("click", () => state.onPick(-1, index));
    const face = state.phase === "play" && state.justSolved === index ? node("g", { class: "suma-reveal" }) : tile;
    if (face !== tile) tile.append(face);
    const fill = winner ? pine : isWrong ? "#f5c5a9" : isHint ? "#e5ef77" : "#d7e7c7";
    face.append(
      polygon(rim, { class: "suma-face", fill, stroke: pine, "stroke-width": canPick ? 2.1 : 1.7 }),
      polygon(pentagon(outerRadius - 5), { fill: "none", stroke: winner ? "#97bb7c" : "#98af8d", "stroke-width": 0.9, "pointer-events": "none" }),
      label(letters[index], 0, -36, 12, { fill: winner ? "#e7f2ce" : "#506a4e" }),
      label(value, 0, 4, 44, { fill: winner ? "#eff9b3" : pine, "font-weight": winner ? 800 : 700 }),
      node("path", {
        d: "M-5,38 l3.6,3.8 7,-8", fill: "none", stroke: winner ? "#eff9b3" : "#5e7d59", "stroke-width": winner ? 3 : 2,
        "stroke-linejoin": "round", "stroke-linecap": "round", "pointer-events": "none"
      })
    );
    return tile;
  }

  function enableKeyboard(svg, previousKey, activeGroupKey) {
    const controls = Array.from(svg.querySelectorAll(".suma-choice"));
    if (!controls.length) return;
    const previousInGroup = previousKey?.startsWith(activeGroupKey + "-")
      && controls.find(el => el.dataset.boardKey === previousKey);
    const initial = previousInGroup || controls.find(el => el.dataset.boardKey === activeGroupKey + "-0") || controls[0];
    initial.setAttribute("tabindex", "0");
    function moveFocus(next) {
      controls.forEach(button => button.setAttribute("tabindex", button === next ? "0" : "-1"));
      next.focus({ preventScroll: true });
    }
    svg.addEventListener("keydown", event => {
      const index = controls.indexOf(event.target);
      if (index < 0) return;
      const n = controls.length;
      const positions = {
        ArrowLeft: (index + n - 1) % n, ArrowUp: (index + n - 1) % n,
        ArrowRight: (index + 1) % n, ArrowDown: (index + 1) % n, Home: 0, End: n - 1
      };
      if (Object.hasOwn(positions, event.key)) {
        event.preventDefault();
        moveFocus(controls[positions[event.key]]);
      }
    });
    if (previousKey) moveFocus(initial);
  }

  function draw(host, state) {
    const previousHub = host.querySelector("[data-hub]");
    const delivered = state.justSolved;
    const animateDelivery = previousHub && Number.isInteger(delivered) && state.solved[delivered]
      && !previousHub.querySelector('[data-hub-number="' + delivered + '"]');
    const open = state.phase !== "play";
    const previousKey = host.contains(document.activeElement) ? document.activeElement?.dataset.boardKey : null;
    const svg = node("svg", {
      viewBox: "-212 -220 424 402", width: "100%", height: "100%",
      class: "suma-rosette", role: "group", "aria-label": "Flor de cinco pétalos con un pentágono central",
      "stroke-linejoin": "round", "stroke-linecap": "round",
      "font-family": "var(--game-number-font, 'DM Sans', 'Avenir Next', system-ui, sans-serif)"
    });
    svg.style.cssText = "display:block;max-width:100%;user-select:none;-webkit-user-select:none;touch-action:manipulation;overflow:visible;";
    const description = node("desc");
    description.textContent = "Usa las flechas para recorrer las cifras y pulsa Intro para elegir.";
    const style = node("style");
    style.textContent = `
      .suma-rosette .suma-choice, .suma-rosette .suma-shortcut { cursor:pointer; outline:none; }
      .suma-rosette .suma-flight, .suma-rosette .suma-bloom { display:none; }
      .suma-rosette .suma-choice:focus-visible .suma-face { stroke:#193b2d; stroke-width:4; }
      @media (hover:hover) { .suma-rosette .suma-choice:hover .suma-face, .suma-rosette .suma-shortcut:hover .suma-face { filter:brightness(.94); } }
      @media (prefers-reduced-motion:no-preference) {
        .suma-rosette .suma-reveal { transform-box:fill-box; transform-origin:center; animation:suma-tile-arrive .24s ease-out both; }
        .suma-rosette .suma-hub-opening { animation:suma-center-appear .38s ease-out both; }
        .suma-rosette .suma-bloom { display:inline; transform-box:fill-box; transform-origin:center; animation:suma-unfurl .4s ease-out both; }
        @keyframes suma-center-appear { from { opacity:.63; } to { opacity:1; } }
        @keyframes suma-unfurl {
          0% { opacity:.85; transform:scale(.56); }
          70% { opacity:.65; }
          100% { opacity:0; transform:scale(1); }
        }
        .suma-rosette .suma-flight { display:inline; animation:suma-inward .54s cubic-bezier(.27,.65,.25,1) both; }
        @keyframes suma-inward {
          0% { opacity:0; transform:translate(var(--from-x),var(--from-y)) scale(.7); }
          18% { opacity:1; }
          82% { opacity:1; }
          100% { opacity:0; transform:translate(var(--to-x),var(--to-y)) scale(.85); }
        }
        @keyframes suma-tile-arrive { from { opacity:.65; transform:scale(.94); } to { opacity:1; transform:scale(1); } }
      }
    `;
    svg.append(description, style, hub(state, open && animateDelivery));
    const order = [0, 1, 2, 3, 4];
    if (state.phase === "play" && order.includes(state.active)) {
      // Draw the current group's outline last so every shared edge stays visible.
      order.splice(state.active, 1);
      order.push(state.active);
    }
    for (const i of order) {
      const [x, y] = polar(open ? openDistance : centerDistance, direction(i));
      const tile = state.solved[i] || state.phase !== "play" ? resultTile(i, state) : dividedTile(i, state);
      const scale = open ? openPetalRadius / outerRadius : 1;
      tile.setAttribute("transform", "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ") scale(" + scale + ")");
      svg.append(tile);
    }
    if (animateDelivery) svg.append(incomingAnswer(delivered, state));
    host.replaceChildren(svg);
    enableKeyboard(svg, previousKey, state.phase === "play" ? String(state.active) : "center");
  }

  window.SumaBoard = { draw };
})();
