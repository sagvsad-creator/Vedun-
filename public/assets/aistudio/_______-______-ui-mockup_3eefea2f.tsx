import React, { useState } from "react";

type Truth = "verified" | "halftruth" | "false";

interface TaleArc {
  id: string;
  title: string;
  act: number;
  state: "seeded" | "ripening" | "resolved" | "broken";
  clueCount: number;
  clueMax: number;
  fragments: string[]; // по мере сбора
}

interface TaleEntry {
  id: string;
  arcId: string;
  title: string;
  truth: Truth;
  checked: boolean; // прожито: false-записи раскрываются как ложь
  source: string;
  day: number;
  text: string;
}

interface Rumor {
  id: string;
  text: string;
  checked: boolean;
  isLie: boolean;
  day: number;
}

const ARCS: TaleArc[] = [
  {
    id: "kolobok", title: "Тесто и кровь", act: 1, state: "ripening",
    clueCount: 2, clueMax: 4,
    fragments: [
      "Испекли его из крови старика Ярина, чтоб голод отступил.",
      "Отлежал бока, покатился с окна на лавку, с лавки на пол…",
    ],
  },
  {
    id: "geese", title: "Гуси и перины", act: 2, state: "seeded",
    clueCount: 1, clueMax: 4,
    fragments: ["Ребёнку холодно спать — перина вздыхает. Вздохнёт раз десять — и полетит."],
  },
  {
    id: "own", title: "Печь и порог", act: 3, state: "ripening",
    clueCount: 1, clueMax: 3,
    fragments: ["Что народ перестал рассказывать — стекается на дно кургана и гниёт."],
  },
];

const ENTRIES: TaleEntry[] = [
  { id: "e1", arcId: "kolobok", title: "Кровь в тесте", truth: "verified", checked: true, source: "диалог: Зоряна", day: 3, text: "Тесто в амбаре пекли с кровью старика Ярина. Деревня знает. Деревня молчит." },
  { id: "e2", arcId: "kolobok", title: "Он не убивает", truth: "verified", checked: true, source: "контракт: след у стогов", day: 4, text: "Существо пробует и отпускает. Помнит людей как своих из избы." },
  { id: "e3", arcId: "kolobok", title: "Лиса — приговор", truth: "halftruth", checked: false, source: "слух: странник", day: 2, text: "Лиса не животное. Лиса — приговор с ногами." },
  { id: "e4", arcId: "geese", title: "Ходок по крышам", truth: "halftruth", checked: false, source: "диалог: дети", day: 5, text: "Настоящий был тут ночью, по крышам ходил." },
  { id: "e5", arcId: "geese", title: "Она нанимает", truth: "halftruth", checked: false, source: "слух: странник", day: 5, text: "Баба на курьих ножках детей не ест. Она их нанимает." },
  { id: "e6", arcId: "own", title: "Сказка для малых детей", truth: "false", checked: true, source: "слух: странник", day: 1, text: "Колобок — сказка для малых детей." },
  { id: "e7", arcId: "own", title: "Дно из сказок", truth: "false", checked: false, source: "слух: странник", day: 6, text: "На кургане дно из сказок." },
];

const RUMORS: Rumor[] = [
  { id: "r1", text: "У Мокрой гривы леший скотину гоняет. Отдаёт, если первую рыбу на берег ему положить.", checked: false, isLie: false, day: 2 },
  { id: "r2", text: "Колобок — сказка для малых детей. Пока у тебя самого не испечётся.", checked: true, isLie: true, day: 1 },
  { id: "r3", text: "Спать детей холодно — перина вздыхает и полетит.", checked: false, isLie: false, day: 5 },
  { id: "r4", text: "На кургане дно из сказок. Что перестали рассказывать — туда и течёт.", checked: false, isLie: true, day: 6 },
];

const RIGHTNESS = { level: "known", label: "Свой по приметам" };

const stateLabel: Record<string, string> = {
  seeded: "зарождается", ripening: "дозревает", resolved: "развязана", broken: "нарушена",
};

const arcColor: Record<string, string> = {
  seeded: "#7d8a75", ripening: "#d8a542", resolved: "#9ab07a", broken: "#b04a3a",
};

function statusStyle(truth: Truth, checked: boolean): { color: string; label: string; strike?: boolean } {
  if (truth === "verified") return { color: "#d8b45a", label: "проверено" };
  if (truth === "halftruth") return { color: "#9a9a92", label: "полуправда" };
  return checked
    ? { color: "#b04a3a", label: "ложь", strike: true }
    : { color: "#9a9a92", label: "полуправда" };
}

export default function App() {
  const [tab, setTab] = useState<"arcs" | "entries" | "rumors">("arcs");
  const [openArc, setOpenArc] = useState<string | null>("kolobok");

  return (
    <div className="min-h-screen w-full flex items-start justify-center p-4 md:p-8"
         style={{ background: "radial-gradient(ellipse at 50% 0%, #232820 0%, #14170f 55%, #0c0e09 100%)", fontFamily: "Georgia, 'Times New Roman', serif" }}>

      <div className="w-full max-w-3xl rounded-lg overflow-hidden shadow-2xl"
           style={{ border: "1px solid #3a3d2e", background: "linear-gradient(180deg, #1c1f16 0%, #171a11 100%)" }}>

        {/* header */}
        <header className="px-5 py-4 flex items-center justify-between"
                style={{ borderBottom: "1px solid #33362a", background: "linear-gradient(180deg, #22251b, #1b1e14)" }}>
          <div>
            <h1 className="text-xl tracking-wide" style={{ color: "#e2d9b8" }}>Тетрадь</h1>
            <p className="text-xs mt-0.5" style={{ color: "#7d7a63" }}>сказки этих земель — записаны и прожиты</p>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-widest" style={{ color: "#6b6852" }}>Правость</div>
            <div className="text-sm" style={{ color: "#c9a86a" }}>{RIGHTNESS.label}</div>
          </div>
        </header>

        {/* tabs */}
        <nav className="flex px-4 pt-3 gap-1" style={{ borderBottom: "1px solid #33362a" }}>
          {([["arcs", "Сказки"], ["entries", "Обрывки"], ["rumors", "Слухи"]] as const).map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)}
              className="px-4 py-2 text-sm rounded-t transition-colors"
              style={{
                color: tab === id ? "#e2d9b8" : "#8a8770",
                background: tab === id ? "#242819" : "transparent",
                borderBottom: tab === id ? "2px solid #c9a86a" : "2px solid transparent",
              }}>{label}</button>
          ))}
        </nav>

        <div className="p-5 max-h-[60vh] overflow-y-auto">
          {tab === "arcs" && (
            <ul className="space-y-3">
              {ARCS.map((a) => {
                const open = openArc === a.id;
                return (
                  <li key={a.id} className="rounded"
                      style={{ border: `1px solid ${open ? arcColor[a.state] : "#33362a"}`, background: open ? "#1f2318" : "#1a1d13" }}>
                    <button onClick={() => setOpenArc(open ? null : a.id)}
                            className="w-full px-4 py-3 flex items-center justify-between text-left">
                      <div>
                        <span className="text-sm font-bold" style={{ color: "#e2d9b8" }}>{a.title}</span>
                        <span className="ml-2 text-[11px]" style={{ color: "#6b6852" }}>Акт {a.act}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[11px]" style={{ color: arcColor[a.state] }}>{stateLabel[a.state]}</span>
                        <div className="flex gap-1">
                          {Array.from({ length: a.clueMax }).map((_, i) => (
                            <span key={i} className="w-2.5 h-2.5 rounded-full inline-block"
                                  style={{ background: i < a.clueCount ? "#c9a86a" : "#2c2f22", border: "1px solid #3a3d2e" }} />
                          ))}
                        </div>
                      </div>
                    </button>
                    {open && (
                      <div className="px-4 pb-4 space-y-2">
                        {a.fragments.map((f, i) => (
                          <p key={i} className="text-sm italic leading-relaxed" style={{ color: "#b8b096" }}>«{f}»</p>
                        ))}
                        {Array.from({ length: a.clueMax - a.clueCount }).map((_, i) => (
                          <p key={`m${i}`} className="text-sm" style={{ color: "#4d4b3c" }}>………{i === a.clueMax - a.clueCount - 1 ? "" : "…"}</p>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {tab === "entries" && (
            <ul className="space-y-2">
              {ENTRIES.map((e) => {
                const st = statusStyle(e.truth, e.checked);
                return (
                  <li key={e.id} className="px-4 py-3 rounded" style={{ border: "1px solid #33362a", background: "#1a1d13" }}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-bold" style={{ color: st.strike ? "#8a5a50" : "#e2d9b8", textDecoration: st.strike ? "line-through" : "none" }}>
                        {e.title}
                      </span>
                      <span className="text-[11px] whitespace-nowrap" style={{ color: st.color }}>{st.label}</span>
                    </div>
                    <p className="text-sm mt-1 leading-relaxed" style={{ color: "#a8a288", textDecoration: st.strike ? "line-through" : "none" }}>
                      {e.text}
                    </p>
                    <div className="text-[11px] mt-1.5" style={{ color: "#5d5a48" }}>
                      {e.source} · день {e.day} · арка: {ARCS.find((a) => a.id === e.arcId)?.title}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {tab === "rumors" && (
            <ul className="space-y-2">
              {RUMORS.map((r) => (
                <li key={r.id} className="px-4 py-3 rounded" style={{ border: "1px solid #33362a", background: "#1a1d13" }}>
                  <p className="text-sm italic leading-relaxed"
                     style={{ color: r.checked && r.isLie ? "#8a5a50" : "#a8a288", textDecoration: r.checked && r.isLie ? "line-through" : "none" }}>
                    «{r.text}»
                  </p>
                  <div className="text-[11px] mt-1.5" style={{ color: "#5d5a48" }}>
                    {r.checked && r.isLie ? "опровергнуто: прожито" : r.checked ? "подтверждено" : "не проверено · день " + r.day}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <footer className="px-5 py-3 text-[11px]" style={{ borderTop: "1px solid #33362a", color: "#5d5a48" }}>
          T — открыть · проверяется прожитием, не чтением · клей: воск — правда, уголь — полуправда, охра — ложь
        </footer>
      </div>
    </div>
  );
}