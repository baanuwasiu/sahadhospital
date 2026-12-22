import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  QrCode,
  Share2,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import QRCode from "qrcode";
import { Logo } from "../components/ui";
import {
  FEEDBACK_EMAIL,
  FEEDBACK_WHATSAPP_NUMBER,
  copyText,
  feedbackFormUrl,
  whatsAppUrl,
} from "../lib/feedback";
type CopiedField = "link" | "message" | null;

export function FeedbackSharePage() {
  const formLink = useMemo(() => feedbackFormUrl(), []);
  const [message, setMessage] = useState(
    () =>
      `Hello,\n\nSahad Hospitals is shaping a new accounting workspace, and we want to hear from everyone who records, checks, approves or relies on financial information.\n\nPlease take 5–7 minutes to share your experience using this short questionnaire:\n${formLink}\n\nYour name is optional. At the end, you can send your answers privately via WhatsApp or copy them. Thank you.`,
  );
  const [copied, setCopied] = useState<CopiedField>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrError, setQrError] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(formLink, {
      width: 480,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#102b3fff", light: "#ffffffff" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrError(true);
      });
    return () => {
      active = false;
    };
  }, [formLink]);

  const copy = async (text: string, field: CopiedField) => {
    const ok = await copyText(text);
    if (!ok) {
      toast.error("Could not copy automatically. Select the text and copy it manually.");
      return;
    }
    setCopied(field);
    toast.success(field === "link" ? "Form link copied" : "Invitation message copied");
    window.setTimeout(() => setCopied((current) => (current === field ? null : current)), 1800);
  };

  const shareOnWhatsApp = () => {
    window.open(whatsAppUrl(message, false), "_blank", "noopener,noreferrer");
  };

  const downloadQr = () => {
    if (!qrDataUrl) return;
    const anchor = document.createElement("a");
    anchor.href = qrDataUrl;
    anchor.download = "sahad-accounting-questionnaire-qr.png";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  return (
    <div className="feedback-page feedback-page--share">
      <header className="feedback-header">
        <a href="/" className="feedback-header__brand" aria-label="Back to Sahad Hospitals workspace">
          <Logo />
        </a>
        <span className="feedback-header__tag">Questionnaire share kit</span>
      </header>

      <main className="feedback-main fb-share">
        <div className="fb-share__intro">
          <div>
            <p className="eyebrow">Asaa Royals Associates · Stakeholder engagement</p>
            <h1>Share the questionnaire.</h1>
            <p className="fb-share__lede">
              One simple link, an invitation you can send in WhatsApp and a QR code for in-person collection. All three
              point to the same mobile-friendly form.
            </p>
          </div>
          <a href="/feedback" target="_blank" rel="noreferrer" className="fb-btn fb-btn--primary">
            Preview the form <ExternalLink size={16} />
          </a>
        </div>

        <div className="fb-share-grid">
          <div className="fb-share-col">
            <section className="fb-share-card fb-share-card--link">
              <div className="fb-share-card__head">
                <div>
                  <p className="fb-kicker">01 · The link</p>
                  <h2>Send this to every stakeholder.</h2>
                </div>
                <span className="fb-share-card__icon"><Share2 size={18} /></span>
              </div>
              <div className="fb-link-box">
                <span>{formLink}</span>
                <button type="button" className="fb-btn fb-btn--primary fb-btn--sm" onClick={() => copy(formLink, "link")}>
                  {copied === "link" ? <Check size={15} /> : <Copy size={15} />} {copied === "link" ? "Copied" : "Copy link"}
                </button>
              </div>
              <p className="fb-share-note">
                On the live Vercel site this resolves automatically to your own domain <code>/feedback</code>. Works on
                phones, tablets and laptops.
              </p>
            </section>

            <section className="fb-share-card fb-share-card--message">
              <div className="fb-share-card__head">
                <div>
                  <p className="fb-kicker">02 · Ready-to-send WhatsApp message</p>
                  <h2>Make the ask personal.</h2>
                </div>
                <span className="fb-share-card__icon"><MessageCircle size={18} /></span>
              </div>
              <textarea
                className="fb-textarea fb-share-textarea"
                value={message}
                rows={11}
                aria-label="Invitation message"
                onChange={(event) => setMessage(event.target.value)}
              />
              <div className="fb-share-card__actions">
                <button type="button" className="fb-btn fb-btn--primary" onClick={shareOnWhatsApp}>
                  <MessageCircle size={17} /> Share on WhatsApp
                </button>
                <button type="button" className="fb-btn fb-btn--outline" onClick={() => copy(message, "message")}>
                  {copied === "message" ? <Check size={16} /> : <Copy size={16} />} {copied === "message" ? "Copied" : "Copy message"}
                </button>
              </div>
              <p className="fb-share-note">
                Edit the message before sharing if you want to add a name, team or response deadline. WhatsApp opens with
                your message ready — choose a person, group or broadcast.
              </p>
            </section>
          </div>

          <div className="fb-share-col">
            <section className="fb-share-card fb-share-card--qr">
              <div className="fb-share-card__head">
                <div>
                  <p className="fb-kicker">03 · In-person</p>
                  <h2>QR code</h2>
                </div>
                <span className="fb-share-card__icon"><QrCode size={18} /></span>
              </div>
              <div className="fb-qr-frame">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt={`QR code linking to ${formLink}`} />
                ) : qrError ? (
                  <span>QR code could not be generated on this device.</span>
                ) : (
                  <span>Generating QR code…</span>
                )}
              </div>
              <div className="fb-share-card__foot">
                <span><Smartphone size={14} /> Print or show at meetings and wards.</span>
                <button type="button" className="fb-btn fb-btn--outline fb-btn--sm" onClick={downloadQr} disabled={!qrDataUrl}>
                  <Download size={15} /> Download
                </button>
              </div>
            </section>

            <section className="fb-share-card fb-share-card--tips">
              <div className="fb-share-card__head">
                <div>
                  <p className="fb-kicker">04 · Getting useful responses</p>
                  <h2>A few simple tips</h2>
                </div>
                <span className="fb-share-card__icon"><CheckCircle2 size={18} /></span>
              </div>
              <ul className="fb-tips">
                <li><strong>Reach beyond finance.</strong> Invite management, clinical leads, nursing, revenue/HMO officers, procurement/store, IT and anyone who relies on reports.</li>
                <li><strong>One clear ask.</strong> Say how long it takes — about 5–7 minutes — and that anonymous responses are welcome.</li>
                <li><strong>Give a deadline.</strong> Three to five working days works well. Send one gentle reminder after day three.</li>
                <li><strong>Keep replies together.</strong> Ask them to use the form’s WhatsApp/copy buttons rather than replying in different threads.</li>
                <li><strong>Offer an alternative.</strong> For staff who prefer a conversation, use the last question to arrange a short follow-up.</li>
              </ul>
            </section>
          </div>

          <section className="fb-share-card fb-share-card--settings">
            <div className="fb-share-card__head">
              <div>
                <p className="fb-kicker">05 · For the coordinator</p>
                <h2>Where replies go</h2>
              </div>
              <span className="fb-share-card__icon"><CheckCircle2 size={18} /></span>
            </div>
            <div className="fb-delivery-list">
              <div>
                <span>WhatsApp replies</span>
                <strong className={FEEDBACK_WHATSAPP_NUMBER ? "is-on" : "is-off"}>
                  {FEEDBACK_WHATSAPP_NUMBER ? "Sent to the project coordinator" : "Respondent chooses the contact"}
                </strong>
              </div>
              <div>
                <span>Email replies</span>
                <strong className={FEEDBACK_EMAIL ? "is-on" : "is-off"}>
                  {FEEDBACK_EMAIL || "Not configured"}
                </strong>
              </div>
              <div>
                <span>Stored on this website?</span>
                <strong className="is-off">No — replies arrive through WhatsApp, email or copied text</strong>
              </div>
            </div>
            {(!FEEDBACK_WHATSAPP_NUMBER || !FEEDBACK_EMAIL) && (
              <div className="fb-coordinator-note">
                <strong>To send replies straight to one inbox:</strong> set the Vercel environment variables
                {!FEEDBACK_WHATSAPP_NUMBER && <> <code>VITE_FEEDBACK_WHATSAPP_NUMBER</code> (international format, e.g. 2348…)</>} 
                {!FEEDBACK_EMAIL && <> and <code>VITE_FEEDBACK_EMAIL</code></>} and redeploy. Until then, WhatsApp opens
                with the answers ready and the respondent selects your project contact to send them.
              </div>
            )}
          </section>
        </div>

        <a href="/" className="fb-back-link"><ArrowLeft size={15} /> Back to the accounting workspace</a>
      </main>

      <footer className="feedback-footer">
        <span>Prepared by Asaa Royals Associates for Sahad Hospitals Ltd</span>
        <span>Share kit · Link, QR code and WhatsApp invitation</span>
      </footer>
    </div>
  );
}
