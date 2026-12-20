// «Учебник» для новых языков («Грамматика» и «Времена»): список тем по уровням → урок → короткий тест с выбором ответа.
// Данные — JSON из miniapp_tests/build_lang.py: { sections: [{ title, topics: [{ id, name, sub, blocks: [{ h, p: [], rows: [[слово, перевод]] }], ex: [{ q, a, d: [], w }] }] }] }.
// Результаты лежат там же, где у «Времён» (progress.data.tenses), с приставкой: { "g_art": { best, last, n } } — поэтому сохраняются и объединяются без правок storage.js.
import { fitBlanks, MASTERED } from "./tenses.js?v=37";

const CHEV = '<svg class="chev" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

export function initBook(ctx, { file, prefix, mapBody, lessonBody, mapView, lessonView }) {
  const { make, play, $, getProgress, version, shuffle, animateList, showView } = ctx;
  let data = null;      // JSON учебника
  let cur = null;       // { topic, test: null | { items, i, right, picked, wrong } }

  const recs = () => (getProgress().data.tenses || (getProgress().data.tenses = {}));
  const rec = (id) => recs()[prefix + id] || {};
  const card = (...kids) => { const c = make("div", "item tcard"); c.append(...kids); return c; };
  const button = (cls, text, onClick) => { const b = make("button", cls, text); b.addEventListener("click", onClick); return b; };
  const openTopic = (topic) => { cur = { topic, test: null }; showView(lessonView); };

  // ---------- список тем ----------
  async function renderMap() {
    const body = $(mapBody);
    if (!data) {
      body.replaceChildren(make("div", "empty", "Загрузка…"));
      try { data = await fetch(`${file}?v=${version}`).then((r) => r.json()); }
      catch { body.replaceChildren(make("div", "empty", "Не удалось загрузить уроки.\nПроверьте интернет и откройте раздел ещё раз.")); return; }
    }
    body.replaceChildren();
    for (const s of data.sections) {
      body.append(make("div", "sechead achhead", s.title));
      for (const t of s.topics) {
        const best = rec(t.id).best || 0;
        const row = button("item tplace", "", () => openTopic(t));
        const txt = make("span", "ttxt");
        txt.append(make("span", "mtitle", t.name), make("span", "tsub muted", t.sub));
        row.append(txt);
        if (best) row.append(make("span", "bookpct" + (best >= MASTERED ? " done" : ""), `${best}%`));
        row.insertAdjacentHTML("beforeend", CHEV);
        body.append(row);
      }
    }
    animateList(body, { entrance: true, bottomEl: $("bar") });
  }

  // ---------- урок ----------
  function renderLesson() {
    if (!cur) { showView(mapView); return; }
    if (cur.test) { renderTest(); return; }
    const t = cur.topic, body = $(lessonBody);
    const head = make("div", "thead");
    head.append(make("h2", "", t.name), make("div", "tru muted", t.sub));
    body.replaceChildren(head);
    for (const b of t.blocks) {
      const c = card();
      if (b.h) c.append(make("div", "sechead", b.h));
      for (const line of b.p) c.append(make("p", "tmean", line));
      for (const [word, ru] of b.rows) {
        const row = make("div", "bookrow");
        row.append(make("div", "ten", word), make("div", "tru muted", ru));
        c.append(row);
      }
      body.append(c);
    }
    if (rec(t.id).best) body.append(make("p", "tnote", `Лучший результат: ${rec(t.id).best}%`));
    if (t.ex.length) body.append(button("btn primary wide", `Пройти тест · вопросов: ${t.ex.length}`, startTest));
    animateList(body, { entrance: true, bottomEl: $("bar") });
    window.scrollTo(0, 0);
  }

  // ---------- тест ----------
  function startTest() {
    const items = shuffle(cur.topic.ex).map((e) => ({ ...e, opts: shuffle([e.a, ...e.d]) }));
    cur.test = { items, i: 0, right: 0, picked: null, wrong: [] };
    renderTest();
    window.scrollTo(0, 0);
  }

  function sentence(q, fill, cls) {
    const s = make("div", "qsentence");
    const [a, b] = q.split("___");
    if (b === undefined) { s.textContent = q; return s; }     // вопрос без пропуска
    const blank = make("span", "blank" + (cls ? " " + cls : ""));
    blank.append(make("span", "binner", fill || "?"));
    s.append(a, blank, b);
    return s;
  }

  function renderTest() {
    const body = $(lessonBody), T = cur.test, t = cur.topic;
    body.replaceChildren();
    const box = make("div", "gamecard");
    if (T.i >= T.items.length) {
      const pct = Math.round((T.right / T.items.length) * 100), r = { ...rec(t.id) };
      r.last = pct; r.best = Math.max(r.best || 0, pct); r.n = (r.n || 0) + 1;
      recs()[prefix + t.id] = r;
      getProgress().save();
      box.append(make("h2", "", t.name), make("div", "gamescore", `${T.right} из ${T.items.length}`),
        make("p", "", pct >= MASTERED ? "Тема освоена!" : "Перечитайте урок и попробуйте ещё раз"));
      for (const it of T.wrong) {
        const row = make("div", "twrong");
        row.append(sentence(it.q, it.a, "ok"), make("div", "qnote muted", it.w));
        box.append(row);
      }
      box.append(button("btn primary wide", "Ещё раз", startTest), button("btn wide", "К уроку", () => openTopic(t)), button("btn wide", "К темам", () => showView(mapView)));
    } else {
      const item = T.items[T.i], answered = T.picked !== null, ok = answered && T.picked === item.a;
      const headRow = make("div", "gamehead"), quit = button("gamequit", "", () => openTopic(t));
      quit.setAttribute("aria-label", "Выйти из теста");
      quit.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 6l12 12M18 6L6 18"/></svg>';
      headRow.append(make("span", "muted", `Вопрос ${T.i + 1} из ${T.items.length}`), make("span", "muted", `Верно: ${T.right}`), quit);
      const bar = make("div", "track"), fill = make("i");
      fill.style.width = `${(T.i / T.items.length) * 100}%`;
      bar.append(fill);
      const opts = make("div", "topts");
      for (const o of item.opts) {
        const b = make("button", "btn", o);
        if (answered) { b.disabled = true; if (o === item.a) b.classList.add("ok"); else if (o === T.picked) b.classList.add("bad"); }
        else b.addEventListener("click", () => { T.picked = o; if (o === item.a) T.right += 1; else T.wrong.push(item); play(o === item.a ? "correct" : "error"); renderTest(); });
        opts.append(b);
      }
      box.append(headRow, bar, make("div", "qlabel", "Выберите верный ответ"), sentence(item.q, answered ? item.a : "", answered ? "ok" : ""), opts);
      if (answered) {
        box.append(make("div", "qfeedback " + (ok ? "ok" : "bad"), ok ? "Верно!" : `Неверно. Правильно: «${item.a}»`), make("div", "qnote muted", item.w),
          button("btn primary wide", T.i + 1 >= T.items.length ? "Результат" : "Далее", () => { T.i += 1; T.picked = null; renderTest(); window.scrollTo(0, 0); }));
      }
    }
    body.append(box);
    fitBlanks(body);
  }

  /** Сколько тем освоено (для подписи в «Больше»). */
  const mastered = () => Object.entries(recs()).filter(([id, r]) => id.startsWith(prefix) && r && r.best >= MASTERED).length;

  return { renderMap, renderLesson, mastered };
}
