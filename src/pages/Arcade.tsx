import { I } from "../ui/icons";

const GAME = "/play/raid/index.html";

const STEPS = [
  { icon: I.user, title: "Pick an operator", text: "Six fighters, each with their own speed, armour and gun." },
  { icon: I.map, title: "Pick a level", text: "Five neon levels. Clear one to unlock the next." },
  { icon: I.swords, title: "Push forward", text: "Clear each wave to open the gate. The last level ends with a boss." },
];

const PHONE = [
  ["Left stick", "Move"],
  ["Drag the screen", "Look around"],
  ["Shoot", "Fires and locks on"],
  ["Nade · Roll · Swap", "Grenade, dodge, change gun"],
];
const KEYS = [
  ["W A S D", "Move · Shift sprints"],
  ["Mouse", "Look and aim · click shoots"],
  ["Space · G · E", "Roll · grenade · swap gun"],
  ["Esc", "Pause"],
];

export function Arcade() {
  return (
    <main className="page ar">
      <span className="eyebrow">ChainQuest Arcade</span>
      <h1 className="page-title">Play between quests</h1>
      <p className="muted ar-lede">A free action game in your browser. No sign-in, nothing to install.</p>

      <a className="ar-hero" href={GAME}>
        <img src="/play/raid/cover.webp" alt="Neon Raid gameplay" />
        <div className="ar-shade" />
        <div className="ar-hero-in">
          <span className="chip live">New</span>
          <h2>Neon Raid</h2>
          <p>Fight up a neon corridor, wave by wave, to the Warden.</p>
          <span className="btn primary lg ar-play">
            <I.gamepad /> Play now
          </span>
        </div>
      </a>

      <section className="ar-sec">
        <h3 className="ar-h">How it works</h3>
        <div className="ar-steps">
          {STEPS.map((s, i) => (
            <div key={s.title} className="ar-step">
              <span className="ar-n">{i + 1}</span>
              <s.icon />
              <b>{s.title}</b>
              <span className="faint">{s.text}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="ar-sec ar-ctrls">
        <div>
          <h3 className="ar-h">On a phone</h3>
          <p className="faint ar-note">Turn your phone sideways. The game plays in landscape.</p>
          <dl>
            {PHONE.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h3 className="ar-h">On a computer</h3>
          <p className="faint ar-note">A controller works too.</p>
          <dl>
            {KEYS.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <p className="faint ar-foot">
        <I.lock style={{ width: 13, height: 13, verticalAlign: -2 }} /> Your unlocked levels and stars are saved on this device. More games are on the way.
      </p>

      <a className="btn primary lg ar-sticky" href={GAME}>
        <I.gamepad /> Play Neon Raid
      </a>
    </main>
  );
}
