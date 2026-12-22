import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  FileText,
  Mail,
  MessageCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Logo } from "../components/ui";
import {
  CHALLENGE_OPTIONS,
  CHANNEL_OPTIONS,
  DEVICE_OPTIONS,
  FEEDBACK_EMAIL,
  FEEDBACK_STEPS,
  FEEDBACK_WHATSAPP_NUMBER,
  FREQUENCY_OPTIONS,
  PRIORITY_ITEMS,
  PRIORITY_LABELS,
  RELATIONSHIP_OPTIONS,
  SOURCE_OPTIONS,
  SUPPORT_OPTIONS,
  TASK_OPTIONS,
  clearFeedbackDraft,
  copyText,
  downloadTextFile,
  emailFeedbackUrl,
  emptyFeedbackAnswers,
  formatFeedbackAnswers,
  hasDraftContent,
  loadFeedbackDraft,
  saveFeedbackDraft,
  validateFeedbackStep,
  whatsAppUrl,
  type FeedbackAnswers,
} from "../lib/feedback";
import { cls } from "../lib/format";

type ListKey = "devices" | "tasks" | "sources" | "challenges" | "support";

const labelFor = (options: ReadonlyArray<{ value: string; label: string }>, value: string): string =>
  options.find((option) => option.value === value)?.label ?? "Not answered";

const prettyList = (values: string[]): string => values.join("  ·  ");

function Welcome({
  hasSavedDraft,
  onStart,
}: {
  hasSavedDraft: boolean;
  onStart: () => void;
}) {
  return (
    <div className="fb-welcome">
      <div className="fb-welcome__copy">
        <p className="eyebrow">Sahad Hospitals · Stakeholder voices</p>
        <h1>
          Help us build the <em>right</em> accounting system.
        </h1>
        <p className="fb-welcome__lede">
          Sahad is shaping a bespoke accounting workspace. Tell us how you use financial information today, what gets in
          your way and what would make your work easier.
        </p>
        <p className="fb-welcome__lede fb-welcome__lede--strong">
          Your story matters whether you record entries, review reports, approve spending or simply depend on the numbers.
        </p>
        <div className="fb-welcome__actions">
          <button type="button" className="fb-btn fb-btn--primary fb-btn--xl" onClick={onStart}>
            {hasSavedDraft ? "Continue questionnaire" : "Start questionnaire"} <ArrowRight size={18} />
          </button>
          <span className="fb-welcome__time">
            <Clock3 size={15} /> About 5–7 minutes
          </span>
        </div>
        <div className="fb-welcome__trust">
          <span><ShieldCheck size={15} /> Your name is optional</span>
          <span><MessageCircle size={15} /> Send replies via WhatsApp</span>
          <span><Check size={15} /> No right or wrong answers</span>
        </div>
      </div>
      <aside className="fb-welcome__aside" aria-label="What the questionnaire covers">
        <div className="fb-welcome-card">
          <span className="fb-welcome-card__spark"><Sparkles size={17} /></span>
          <p className="fb-welcome-card__eyebrow">What we’ll ask</p>
          <h2>Five short sections, shaped around your real work.</h2>
          <ol className="fb-welcome-card__steps">
            {FEEDBACK_STEPS.map((step, index) => (
              <li key={step.title}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                {step.title}
              </li>
            ))}
          </ol>
          <p className="fb-welcome-card__foot">
            At the end you can send your answers by WhatsApp or copy them. Nothing is submitted automatically.
          </p>
        </div>
        <p className="fb-welcome__credit">An initiative of Sahad Hospitals Ltd · Questionnaire by Asaa Royals Associates</p>
      </aside>
    </div>
  );
}

export function FeedbackPage() {
  const saved = useMemo(() => loadFeedbackDraft(), []);
  const [answers, setAnswers] = useState<FeedbackAnswers>(() => saved?.answers ?? emptyFeedbackAnswers());
  const [step, setStep] = useState<number>(() => (saved?.started ? saved.step : 0));
  const [started, setStarted] = useState<boolean>(() => saved?.started ?? false);
  const [errors, setErrors] = useState<string[]>([]);
  const [handoff, setHandoff] = useState<"whatsapp" | "copy" | "download" | "email" | null>(null);

  useEffect(() => {
    if (!started) return;
    saveFeedbackDraft({
      answers,
      step,
      started: true,
      savedAt: new Date().toISOString(),
    });
  }, [answers, step, started]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  const clearFeedbackErrors = () => {
    if (errors.length > 0) setErrors([]);
    if (handoff) setHandoff(null);
  };

  const setField = <K extends keyof FeedbackAnswers>(key: K, value: FeedbackAnswers[K]) => {
    setAnswers((previous) => ({ ...previous, [key]: value }));
    clearFeedbackErrors();
  };

  const toggleList = (key: ListKey, value: string) => {
    setAnswers((previous) => {
      const current = previous[key];
      const exists = current.includes(value);
      let next = exists ? current.filter((item) => item !== value) : [...current, value];

      if (key === "tasks") {
        if (!exists && value === "none") next = ["none"];
        else if (!exists && value !== "none") next = next.filter((item) => item !== "none");
      }
      if (key === "challenges") {
        if (!exists && value === "Nothing major") next = ["Nothing major"];
        else if (!exists) next = next.filter((item) => item !== "Nothing major");
      }
      if (key === "support") {
        const nothingExtra = "Nothing extra — I’ll explore it myself";
        if (!exists && value === nothingExtra) next = [nothingExtra];
        else if (!exists) next = next.filter((item) => item !== nothingExtra);
      }
      return { ...previous, [key]: next };
    });
    clearFeedbackErrors();
  };

  const setPriority = (key: string, value: number) => {
    setAnswers((previous) => ({
      ...previous,
      priorities: { ...previous.priorities, [key]: value },
    }));
    clearFeedbackErrors();
  };

  const start = () => {
    setStarted(true);
    setErrors([]);
    setStep(1);
  };

  const next = (event?: FormEvent) => {
    event?.preventDefault();
    if (step === 0) {
      start();
      return;
    }
    if (step >= 1 && step <= 5) {
      const issues = validateFeedbackStep(step, answers);
      if (issues.length > 0) {
        setErrors(issues);
        window.setTimeout(() => {
          document.querySelector(".fb-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 30);
        return;
      }
      setErrors([]);
      setStep(step + 1);
      return;
    }
  };

  const back = () => {
    setErrors([]);
    setStep((current) => Math.max(0, current - 1));
  };

  const reset = () => {
    setAnswers(emptyFeedbackAnswers());
    setStep(0);
    setStarted(false);
    setErrors([]);
    setHandoff(null);
    clearFeedbackDraft();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const summaryText = useMemo(() => formatFeedbackAnswers(answers), [answers]);

  const openWhatsApp = () => {
    window.open(whatsAppUrl(summaryText, true), "_blank", "noopener,noreferrer");
    setHandoff("whatsapp");
  };

  const copyAnswers = async () => {
    const ok = await copyText(summaryText);
    if (ok) {
      setHandoff("copy");
      toast.success("Answers copied — paste them into WhatsApp or email.");
    } else {
      toast.error("Could not copy automatically. Use “Download .txt” instead.");
    }
  };

  const downloadAnswers = () => {
    const date = new Date().toISOString().slice(0, 10);
    const slug = (answers.role || "stakeholder").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    downloadTextFile(`sahad-feedback-${date}-${slug || "stakeholder"}.txt`, summaryText);
    setHandoff("download");
    toast.success("Your answers have been downloaded.");
  };

  const currentStep = step >= 1 && step <= 5 ? FEEDBACK_STEPS[step - 1] : null;
  const progress = step === 0 ? 0 : step >= 6 ? 100 : (step / 5) * 100;

  return (
    <div className="feedback-page">
      <header className="feedback-header">
        <a href="/" className="feedback-header__brand" aria-label="Sahad Hospitals home">
          <Logo />
        </a>
        <span className="feedback-header__tag">Stakeholder questionnaire</span>
      </header>

      <main className="feedback-main">
        {step === 0 ? (
          <Welcome hasSavedDraft={started && hasDraftContent(answers)} onStart={start} />
        ) : (
          <>
            <div className="fb-progress" aria-label={`Questionnaire progress: ${Math.round(progress)} percent`}>
              <div className="fb-progress__top">
                <span>{step === 6 ? "Review & send" : `Step ${step} of 5`}</span>
                <span>{Math.round(progress)}% complete</span>
              </div>
              <div className="fb-progress__bar">
                <span style={{ width: `${progress}%` }} />
              </div>
              <div className="fb-progress__steps">
                {FEEDBACK_STEPS.map((item, index) => {
                  const itemStep = index + 1;
                  const state = step > itemStep || step === 6 ? "done" : step === itemStep ? "current" : "todo";
                  return (
                    <div key={item.title} className={cls("fb-progress__step", `is-${state}`)} aria-current={state === "current" ? "step" : undefined}>
                      <span className="fb-progress__dot">{state === "done" ? <Check size={13} /> : itemStep}</span>
                      <span className="fb-progress__label">{item.short}</span>
                    </div>
                  );
                })}
                <div className={cls("fb-progress__step", step === 6 ? "is-current" : "is-todo")} aria-current={step === 6 ? "step" : undefined}>
                  <span className="fb-progress__dot">6</span>
                  <span className="fb-progress__label">Send</span>
                </div>
              </div>
            </div>

            {step === 6 ? (
              <ReviewStep
                answers={answers}
                summaryText={summaryText}
                handoff={handoff}
                onEdit={(target) => {
                  setErrors([]);
                  setStep(target);
                }}
                onWhatsApp={openWhatsApp}
                onCopy={copyAnswers}
                onDownload={downloadAnswers}
                onEmail={() => setHandoff("email")}
                onReset={reset}
              />
            ) : (
              <form className="fb-card" onSubmit={next} noValidate>
                {errors.length > 0 && (
                  <div className="fb-error-summary" role="alert">
                    <strong>Almost there — a few things still need an answer.</strong>
                    <ul>
                      {errors.map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="fb-card__head">
                  <p className="fb-kicker">
                    {String(step).padStart(2, "0")} · {currentStep?.title}
                  </p>
                  {step === 1 && <h1>First, tell us who you are.</h1>}
                  {step === 2 && <h1>What does your week look like?</h1>}
                  {step === 3 && <h1>Tell us what works — and what gets in the way.</h1>}
                  {step === 4 && <h1>What would make your work easier?</h1>}
                  {step === 5 && <h1>How can we set you up for success?</h1>}
                  <p className="fb-card__intro">
                    {step === 1 && "This helps us understand the person behind the feedback. Your name is optional."}
                    {step === 2 && "Think about the financial information you record, check, approve, explain or rely on."}
                    {step === 3 && "Specific stories are more useful than general opinions. There are no wrong answers."}
                    {step === 4 && "Imagine the new system is already in use. What should it do for you — and what should it never do?"}
                    {step === 5 && "Your answers here shape training, communication and the rollout plan."}
                  </p>
                </div>

                {step === 1 && (
                  <div className="fb-fields">
                    <label className="fb-field">
                      <span className="fb-label">
                        What is your name? <span className="fb-optional">Optional</span>
                      </span>
                      <input
                        className="fb-input"
                        value={answers.name}
                        placeholder="You can stay anonymous"
                        autoComplete="name"
                        onChange={(event) => setField("name", event.target.value)}
                      />
                    </label>
                    <div className="fb-grid-2">
                      <label className="fb-field">
                        <span className="fb-label">What is your role at Sahad Hospitals? <span className="fb-required">Required</span></span>
                        <input
                          className="fb-input"
                          value={answers.role}
                          placeholder="e.g. Finance Officer, Head of Nursing"
                          onChange={(event) => setField("role", event.target.value)}
                        />
                      </label>
                      <label className="fb-field">
                        <span className="fb-label">Which department or unit are you in? <span className="fb-required">Required</span></span>
                        <input
                          className="fb-input"
                          value={answers.department}
                          placeholder="e.g. Finance, Paediatrics, Administration"
                          onChange={(event) => setField("department", event.target.value)}
                        />
                      </label>
                    </div>
                    <fieldset className="fb-fieldset">
                      <legend className="fb-label">How do you relate to the accounting process? <span className="fb-required">Required</span></legend>
                      <div className="fb-choices fb-choices--stack">
                        {RELATIONSHIP_OPTIONS.map((option) => (
                          <label key={option.value} className={cls("fb-choice", answers.relationship === option.value && "is-selected")}>
                            <input
                              type="radio"
                              name="relationship"
                              value={option.value}
                              checked={answers.relationship === option.value}
                              onChange={() => setField("relationship", option.value)}
                            />
                            <span>{option.label}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <div className="fb-grid-2">
                      <fieldset className="fb-fieldset">
                        <legend className="fb-label">How often do you use or rely on accounting information? <span className="fb-required">Required</span></legend>
                        <div className="fb-choices fb-choices--wrap">
                          {FREQUENCY_OPTIONS.map((option) => (
                            <label key={option.value} className={cls("fb-choice fb-choice--pill", answers.frequency === option.value && "is-selected")}>
                              <input
                                type="radio"
                                name="frequency"
                                value={option.value}
                                checked={answers.frequency === option.value}
                                onChange={() => setField("frequency", option.value)}
                              />
                              <span>{option.label}</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                      <fieldset className="fb-fieldset">
                        <legend className="fb-label">Which device(s) would you mostly use? <span className="fb-required">Required</span></legend>
                        <div className="fb-choices fb-choices--wrap">
                          {DEVICE_OPTIONS.map((option) => (
                            <label key={option} className={cls("fb-choice fb-choice--pill", answers.devices.includes(option) && "is-selected")}>
                              <input
                                type="checkbox"
                                checked={answers.devices.includes(option)}
                                onChange={() => toggleList("devices", option)}
                              />
                              <span>{option}</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="fb-fields">
                    <fieldset className="fb-fieldset">
                      <legend className="fb-label">Which of these do you do in or around QBO? <span className="fb-required">Required</span></legend>
                      <p className="fb-hint">Choose as many as apply.</p>
                      <div className="fb-checks fb-checks--two">
                        {TASK_OPTIONS.map((option) => (
                          <label key={option.value} className={cls("fb-check", answers.tasks.includes(option.value) && "is-checked")}>
                            <input
                              type="checkbox"
                              checked={answers.tasks.includes(option.value)}
                              onChange={() => toggleList("tasks", option.value)}
                            />
                            <span>{option.label}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    {answers.tasks.includes("other") && (
                      <label className="fb-field fb-field--nested">
                        <span className="fb-label">What else do you do in or around QBO?</span>
                        <input
                          className="fb-input"
                          value={answers.tasksOther}
                          placeholder="Tell us in a few words"
                          onChange={(event) => setField("tasksOther", event.target.value)}
                        />
                      </label>
                    )}
                    <label className="fb-field">
                      <span className="fb-label">Walk us through the finance tasks you do or depend on in a typical week. <span className="fb-required">Required</span></span>
                      <textarea
                        className="fb-textarea"
                        rows={4}
                        value={answers.weeklyTasks}
                        placeholder="For example: every Monday I check the previous week’s collections, prepare a spending summary for my head of department, and follow up on unpaid supplier bills…"
                        onChange={(event) => setField("weeklyTasks", event.target.value)}
                      />
                      <span className="fb-hint">A few sentences is plenty. Use your own words.</span>
                    </label>
                    <fieldset className="fb-fieldset">
                      <legend className="fb-label">Where does your information usually come from today? <span className="fb-required">Required</span></legend>
                      <div className="fb-checks fb-checks--three">
                        {SOURCE_OPTIONS.map((option) => (
                          <label key={option} className={cls("fb-check", answers.sources.includes(option) && "is-checked")}>
                            <input
                              type="checkbox"
                              checked={answers.sources.includes(option)}
                              onChange={() => toggleList("sources", option)}
                            />
                            <span>{option}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                )}

                {step === 3 && (
                  <div className="fb-fields">
                    <label className="fb-field">
                      <span className="fb-label">What works well for you today? <span className="fb-optional">Optional</span></span>
                      <textarea
                        className="fb-textarea"
                        rows={3}
                        value={answers.likes}
                        placeholder="What do you find useful, clear or reliable about QBO or your current process?"
                        onChange={(event) => setField("likes", event.target.value)}
                      />
                    </label>
                    <label className="fb-field">
                      <span className="fb-label">Tell us about a time the current system got in your way. <span className="fb-required">Required</span></span>
                      <textarea
                        className="fb-textarea"
                        rows={4}
                        value={answers.story}
                        placeholder="What were you trying to do? What happened? How did you work around it — or who had to help?"
                        onChange={(event) => setField("story", event.target.value)}
                      />
                      <span className="fb-hint">A real example helps us fix the right problem.</span>
                    </label>
                    <label className="fb-field">
                      <span className="fb-label">What workarounds do you use? <span className="fb-optional">Optional</span></span>
                      <textarea
                        className="fb-textarea"
                        rows={3}
                        value={answers.workarounds}
                        placeholder="For example: separate Excel trackers, WhatsApp approvals, paper notes, calling a colleague…"
                        onChange={(event) => setField("workarounds", event.target.value)}
                      />
                    </label>
                    <fieldset className="fb-fieldset">
                      <legend className="fb-label">What are your biggest frustrations today? <span className="fb-required">Required</span></legend>
                      <p className="fb-hint">Choose all that apply.</p>
                      <div className="fb-checks fb-checks--two">
                        {CHALLENGE_OPTIONS.map((option) => (
                          <label key={option} className={cls("fb-check", answers.challenges.includes(option) && "is-checked")}>
                            <input
                              type="checkbox"
                              checked={answers.challenges.includes(option)}
                              onChange={() => toggleList("challenges", option)}
                            />
                            <span>{option}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                )}

                {step === 4 && (
                  <div className="fb-fields">
                    <label className="fb-field">
                      <span className="fb-label">If you could change one thing about the new accounting system, what would it do for you? <span className="fb-required">Required</span></span>
                      <textarea
                        className="fb-textarea"
                        rows={3}
                        value={answers.oneChange}
                        placeholder="The one change that would make the biggest difference in your work…"
                        onChange={(event) => setField("oneChange", event.target.value)}
                      />
                    </label>
                    <fieldset className="fb-fieldset">
                      <legend className="fb-label">How important is each of these outcomes to you? <span className="fb-required">Required</span></legend>
                      <p className="fb-hint">1 = not important · 3 = important · 5 = essential</p>
                      <div className="fb-priority-list">
                        {PRIORITY_ITEMS.map((item) => {
                          const rating = answers.priorities[item.key] ?? 0;
                          return (
                            <div className="fb-priority" key={item.key}>
                              <div className="fb-priority__label">{item.label}</div>
                              <div className="fb-scale" role="radiogroup" aria-label={item.label}>
                                {[1, 2, 3, 4, 5].map((value) => (
                                  <label key={value} className={cls("fb-scale__option", rating === value && "is-selected")} title={PRIORITY_LABELS[value]}>
                                    <input
                                      type="radio"
                                      name={`priority-${item.key}`}
                                      value={value}
                                      checked={rating === value}
                                      onChange={() => setPriority(item.key, value)}
                                    />
                                    <span>{value}</span>
                                  </label>
                                ))}
                                <span className="fb-scale__hint">{rating ? PRIORITY_LABELS[rating] : "Tap a number"}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </fieldset>
                    <div className="fb-grid-2">
                      <label className="fb-field">
                        <span className="fb-label">What would make you love the new system? <span className="fb-optional">Optional</span></span>
                        <textarea
                          className="fb-textarea"
                          rows={3}
                          value={answers.love}
                          placeholder="A feature, a feeling, a moment — anything that matters to you."
                          onChange={(event) => setField("love", event.target.value)}
                        />
                      </label>
                      <label className="fb-field">
                        <span className="fb-label">What should we avoid doing? <span className="fb-optional">Optional</span></span>
                        <textarea
                          className="fb-textarea"
                          rows={3}
                          value={answers.avoid}
                          placeholder="What would make the new system frustrating or hard to adopt?"
                          onChange={(event) => setField("avoid", event.target.value)}
                        />
                      </label>
                    </div>
                  </div>
                )}

                {step === 5 && (
                  <div className="fb-fields">
                    <fieldset className="fb-fieldset">
                      <legend className="fb-label">What would help you use the new system confidently from day one? <span className="fb-required">Required</span></legend>
                      <p className="fb-hint">Choose as many as apply.</p>
                      <div className="fb-checks fb-checks--two">
                        {SUPPORT_OPTIONS.map((option) => (
                          <label key={option} className={cls("fb-check", answers.support.includes(option) && "is-checked")}>
                            <input
                              type="checkbox"
                              checked={answers.support.includes(option)}
                              onChange={() => toggleList("support", option)}
                            />
                            <span>{option}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <label className="fb-field">
                      <span className="fb-label">What worries you, if anything, about moving away from QBO? <span className="fb-optional">Optional</span></span>
                      <textarea
                        className="fb-textarea"
                        rows={3}
                        value={answers.concerns}
                        placeholder="For example: losing history, learning a new system, access for my team…"
                        onChange={(event) => setField("concerns", event.target.value)}
                      />
                    </label>
                    <fieldset className="fb-fieldset">
                      <legend className="fb-label">How would you prefer to receive updates about the rollout? <span className="fb-required">Required</span></legend>
                      <div className="fb-choices fb-choices--wrap">
                        {CHANNEL_OPTIONS.map((option) => (
                          <label key={option} className={cls("fb-choice fb-choice--pill", answers.channel === option && "is-selected")}>
                            <input
                              type="radio"
                              name="channel"
                              value={option}
                              checked={answers.channel === option}
                              onChange={() => setField("channel", option)}
                            />
                            <span>{option}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <fieldset className="fb-fieldset">
                      <legend className="fb-label">May we contact you to follow up? <span className="fb-required">Required</span></legend>
                      <div className="fb-choices fb-choices--wrap">
                        <label className={cls("fb-choice fb-choice--pill", answers.followUp === "yes" && "is-selected")}>
                          <input type="radio" name="follow-up" checked={answers.followUp === "yes"} onChange={() => setField("followUp", "yes")} />
                          <span>Yes, that’s fine</span>
                        </label>
                        <label className={cls("fb-choice fb-choice--pill", answers.followUp === "no" && "is-selected")}>
                          <input type="radio" name="follow-up" checked={answers.followUp === "no"} onChange={() => setField("followUp", "no")} />
                          <span>No, thank you</span>
                        </label>
                      </div>
                      {answers.followUp === "yes" && (
                        <label className="fb-field fb-field--nested">
                          <span className="fb-label">Phone or email for follow-up <span className="fb-optional">Optional</span></span>
                          <input
                            className="fb-input"
                            value={answers.contact}
                            placeholder="Your preferred contact details"
                            onChange={(event) => setField("contact", event.target.value)}
                          />
                        </label>
                      )}
                    </fieldset>
                    <label className="fb-field">
                      <span className="fb-label">Anything else we should know? <span className="fb-optional">Optional</span></span>
                      <textarea
                        className="fb-textarea"
                        rows={3}
                        value={answers.anythingElse}
                        placeholder="About your role, your team, or what success would look like for you…"
                        onChange={(event) => setField("anythingElse", event.target.value)}
                      />
                    </label>
                    <label className="fb-consent">
                      <input type="checkbox" checked={answers.consent} onChange={(event) => setField("consent", event.target.checked)} />
                      <span>
                        I agree that my answers may be used to improve Sahad Hospitals’ accounting system. If I add contact
                        details, they will only be used to follow up on this questionnaire.
                      </span>
                    </label>
                  </div>
                )}

                <div className="fb-actions">
                  <button type="button" className="fb-btn fb-btn--ghost" onClick={back}>
                    <ArrowLeft size={17} /> Back
                  </button>
                  <button type="submit" className="fb-btn fb-btn--primary">
                    {step === 5 ? "Review my answers" : "Continue"} <ArrowRight size={17} />
                  </button>
                </div>
                <p className="fb-draft-note">
                  <ShieldCheck size={14} /> Your answers are saved as a draft on this device. Nothing is sent until you choose at the end.
                </p>
              </form>
            )}
          </>
        )}
      </main>
      <footer className="feedback-footer">
        <span>Prepared by Asaa Royals Associates for Sahad Hospitals Ltd</span>
        <span>Private feedback · No automatic submission</span>
      </footer>
    </div>
  );
}

function SummaryBlock({
  title,
  stepNumber,
  onEdit,
  children,
}: {
  title: string;
  stepNumber: number;
  onEdit: (step: number) => void;
  children: React.ReactNode;
}) {
  return (
    <section className="fb-summary-block">
      <div className="fb-summary-block__head">
        <h3>{title}</h3>
        <button type="button" onClick={() => onEdit(stepNumber)} className="fb-edit-link">
          Edit
        </button>
      </div>
      {children}
    </section>
  );
}

function ReviewRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="fb-review-row">
      <span>{label}</span>
      <div>{children}</div>
    </div>
  );
}

function ReviewStep({
  answers,
  summaryText,
  handoff,
  onEdit,
  onWhatsApp,
  onCopy,
  onDownload,
  onEmail,
  onReset,
}: {
  answers: FeedbackAnswers;
  summaryText: string;
  handoff: "whatsapp" | "copy" | "download" | "email" | null;
  onEdit: (step: number) => void;
  onWhatsApp: () => void;
  onCopy: () => void;
  onDownload: () => void;
  onEmail: () => void;
  onReset: () => void;
}) {
  const topPriorities = [...PRIORITY_ITEMS]
    .filter((item) => (answers.priorities[item.key] ?? 0) >= 4)
    .sort((a, b) => (answers.priorities[b.key] ?? 0) - (answers.priorities[a.key] ?? 0));
  const tasksText = answers.tasks
    .map((value) => (value === "other" ? answers.tasksOther || "Something else" : labelFor(TASK_OPTIONS, value)))
    .join("  ·  ");
  return (
    <div className="fb-card fb-card--review">
      {handoff && (
        <div className="fb-thanks" role="status">
          <span className="fb-thanks__icon">
            <CheckCircle2 size={22} />
          </span>
          <div>
            <strong>
              {handoff === "copy" && "Answers copied — thank you."}
              {handoff === "whatsapp" && "WhatsApp has opened — thank you."}
              {handoff === "download" && "Download complete — thank you."}
              {handoff === "email" && "Your email is ready — thank you."}
            </strong>
            <p>
              {handoff === "copy" && "Paste the answers into a WhatsApp message or email to the project team."}
              {handoff === "whatsapp" &&
                (FEEDBACK_WHATSAPP_NUMBER
                  ? "WhatsApp has opened with your answers for the project coordinator. Press Send there to deliver them."
                  : "WhatsApp has opened with your answers ready. Choose the project contact and press Send to deliver them.")}
              {handoff === "download" && "The text file is saved. Attach or paste it into a message to the project team."}
              {handoff === "email" && "Press Send in your email app to deliver your answers."}
            </p>
          </div>
        </div>
      )}
      <div className="fb-card__head">
        <p className="fb-kicker">Review &amp; send</p>
        <h1>One last look before you send.</h1>
        <p className="fb-card__intro">
          Check your answers below. You can go back and edit any section. Nothing is submitted until you send it via
          WhatsApp or copy it.
        </p>
      </div>

      <div className="fb-summary">
        <SummaryBlock title="About you" stepNumber={1} onEdit={onEdit}>
          <ReviewRow label="Name">{answers.name.trim() || "Anonymous"}</ReviewRow>
          <ReviewRow label="Role">{answers.role || "Not answered"}</ReviewRow>
          <ReviewRow label="Department">{answers.department || "Not answered"}</ReviewRow>
          <ReviewRow label="Relationship">{labelFor(RELATIONSHIP_OPTIONS, answers.relationship)}</ReviewRow>
          <ReviewRow label="Frequency">{labelFor(FREQUENCY_OPTIONS, answers.frequency)}</ReviewRow>
          <ReviewRow label="Devices">{prettyList(answers.devices)}</ReviewRow>
        </SummaryBlock>
        <SummaryBlock title="Your work" stepNumber={2} onEdit={onEdit}>
          <ReviewRow label="Tasks">{tasksText || "Not answered"}</ReviewRow>
          <ReviewRow label="Typical week">{answers.weeklyTasks || "Not answered"}</ReviewRow>
          <ReviewRow label="Information sources">{prettyList(answers.sources)}</ReviewRow>
        </SummaryBlock>
        <SummaryBlock title="Your experience" stepNumber={3} onEdit={onEdit}>
          <ReviewRow label="What works">{answers.likes.trim() || "Not answered"}</ReviewRow>
          <ReviewRow label="A time it got in the way">{answers.story || "Not answered"}</ReviewRow>
          <ReviewRow label="Workarounds">{answers.workarounds.trim() || "Not answered"}</ReviewRow>
          <ReviewRow label="Frustrations">{prettyList(answers.challenges)}</ReviewRow>
        </SummaryBlock>
        <SummaryBlock title="Your wish list" stepNumber={4} onEdit={onEdit}>
          <ReviewRow label="The one change">{answers.oneChange || "Not answered"}</ReviewRow>
          <ReviewRow label="Top priorities">
            {topPriorities.length > 0
              ? topPriorities.map((item) => `${item.label} (${answers.priorities[item.key]}/5)`).join("  ·  ")
              : "No outcomes rated 4 or 5"}
          </ReviewRow>
          <ReviewRow label="What would delight you">{answers.love.trim() || "Not answered"}</ReviewRow>
          <ReviewRow label="What to avoid">{answers.avoid.trim() || "Not answered"}</ReviewRow>
        </SummaryBlock>
        <SummaryBlock title="Rollout" stepNumber={5} onEdit={onEdit}>
          <ReviewRow label="Support that helps">{prettyList(answers.support)}</ReviewRow>
          <ReviewRow label="Concerns">{answers.concerns.trim() || "Not answered"}</ReviewRow>
          <ReviewRow label="Update channel">{answers.channel || "Not answered"}</ReviewRow>
          <ReviewRow label="Follow-up">
            {answers.followUp === "yes" ? `Yes${answers.contact ? ` · ${answers.contact}` : ""}` : "No"}
          </ReviewRow>
          <ReviewRow label="Anything else">{answers.anythingElse.trim() || "Not answered"}</ReviewRow>
        </SummaryBlock>
      </div>

      <div className="fb-send-panel">
        <div className="fb-send-panel__copy">
          <p className="fb-kicker">Send your answers</p>
          <h2>Choose whichever is easiest for you.</h2>
          <p>
            {FEEDBACK_WHATSAPP_NUMBER
              ? "Your answers will be sent privately to the project coordinator on WhatsApp."
              : "WhatsApp opens with your answers ready — just choose the project contact and press Send. You can also copy or download them."}
          </p>
        </div>
        <div className="fb-send-actions">
          <button type="button" className="fb-btn fb-btn--primary fb-btn--send" onClick={onWhatsApp}>
            <MessageCircle size={18} /> Send via WhatsApp
          </button>
          <button type="button" className="fb-btn fb-btn--outline" onClick={onCopy}>
            {handoff === "copy" ? <Check size={17} /> : <Copy size={17} />} {handoff === "copy" ? "Copied" : "Copy answers"}
          </button>
          {FEEDBACK_EMAIL && (
            <a
              className="fb-btn fb-btn--outline"
              href={emailFeedbackUrl(`Sahad accounting feedback — ${answers.role || "Stakeholder"}`, summaryText)}
              onClick={onEmail}
            >
              <Mail size={17} /> Send by email
            </a>
          )}
          <button type="button" className="fb-btn fb-btn--ghost" onClick={onDownload}>
            <Download size={17} /> Download .txt
          </button>
        </div>
      </div>

      <div className="fb-review-actions">
        <button type="button" className="fb-btn fb-btn--ghost" onClick={() => onEdit(5)}>
          <ArrowLeft size={17} /> Back to edit
        </button>
        {handoff && (
          <button type="button" className="fb-btn fb-btn--outline" onClick={onReset}>
            <RotateCcw size={16} /> Start another response
          </button>
        )}
      </div>
      <p className="fb-draft-note">
        <FileText size={14} /> {summaryText.length.toLocaleString()} characters ready to send · Your draft stays on this device until you start another response.
      </p>
    </div>
  );
}
