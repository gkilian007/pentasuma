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

  function hub(phase) {
    const center = node("g", { "aria-hidden": "true", "pointer-events": "none" });
    const flipped = Math.PI / 2;
    center.append(
      polygon(pentagon(outerRadius, flipped), { fill: "#f4f3e7", stroke: leaf, "stroke-width": 1.8 }),
      polygon(pentagon(outerRadius - 5, flipped), { fill: "none", stroke: "#d7decd", "stroke-width": 1 })
    );

    // Five interlocking seed shapes echo the silhouette of the whole board.
    const emblem = node("g", { fill: "none", stroke: pine, "stroke-width": 2.2 });
    for (let i = 0; i < 5; i++) {
      emblem.append(node("path", {
        d: "M0,-2 C-6,-6 -11,-15 -7,-23 Q-5,-28 0,-31 Q5,-28 7,-23 C11,-15 6,-6 0,-2Z",
        transform: "rotate(" + i * 72 + ")", fill: i % 2 ? "#c1d9a7" : "#dfebbc"
      }));
    }
    center.append(emblem);
    center.append(node("circle", { r: phase === "won" ? 11 : 7, fill: pine }));
    center.append(node("path", {
      d: phase === "won" ? "M-5,0 -1,4 6,-4" : "M-3.1,0 H3.1 M0,-3.1 V3.1",
      fill: "none", stroke: "#f7f8e9", "stroke-width": 1.7, "stroke-linecap": "round"
    }));
    return center;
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
    const tile = canPick
      ? control("Grupo " + letters[index] + ", resultado " + value, "final-" + index, () => state.onPick(-1, index))
      : node("g", { "aria-label": resultLabel });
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
    const previousKey = host.contains(document.activeElement) ? document.activeElement?.dataset.boardKey : null;
    const svg = node("svg", {
      viewBox: "-212 -220 424 402", width: "100%", height: "100%",
      class: "suma-rosette", role: "group", "aria-label": "Tablero de cinco pentágonos",
      "stroke-linejoin": "round", "stroke-linecap": "round",
      "font-family": "var(--game-number-font, 'DM Sans', 'Avenir Next', system-ui, sans-serif)"
    });
    svg.style.cssText = "display:block;max-width:100%;user-select:none;-webkit-user-select:none;touch-action:manipulation;overflow:visible;";
    const description = node("desc");
    description.textContent = "Usa las flechas para recorrer las cifras y pulsa Intro para elegir.";
    const style = node("style");
    style.textContent = `
      .suma-rosette .suma-choice { cursor:pointer; outline:none; }
      .suma-rosette .suma-choice:focus-visible .suma-face { stroke:#193b2d; stroke-width:4; }
      @media (hover:hover) { .suma-rosette .suma-choice:hover .suma-face { filter:brightness(.94); } }
      @media (prefers-reduced-motion:no-preference) {
        .suma-rosette .suma-reveal { transform-box:fill-box; transform-origin:center; animation:suma-tile-arrive .24s ease-out both; }
        @keyframes suma-tile-arrive { from { opacity:.65; transform:scale(.94); } to { opacity:1; transform:scale(1); } }
      }
    `;
    svg.append(description, style, hub(state.phase));
    const order = [0, 1, 2, 3, 4];
    if (state.phase === "play" && order.includes(state.active)) {
      // Draw the current group's outline last so every shared edge stays visible.
      order.splice(state.active, 1);
      order.push(state.active);
    }
    for (const i of order) {
      const [x, y] = polar(centerDistance, -Math.PI / 2 + i * turn);
      const tile = state.solved[i] || state.phase !== "play" ? resultTile(i, state) : dividedTile(i, state);
      tile.setAttribute("transform", "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ")");
      svg.append(tile);
    }
    host.replaceChildren(svg);
    enableKeyboard(svg, previousKey, state.phase === "play" ? String(state.active) : "final");
  }

  window.SumaBoard = { draw };
})();
