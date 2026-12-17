import { FAQ, STEPS } from './content';

// "How it works" and the FAQ, folded away under the upload area so the landing page shows only
// the tool. It is still pre-rendered into index.html (a closed <details> keeps its content in
// the HTML), so search engines and AI crawlers that don't run JavaScript can read it, and the
// FAQ matches the FAQPage JSON-LD.
export default function About() {
  return (
    <details
      className="about"
      onToggle={(event) => {
        if (event.currentTarget.open) event.currentTarget.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      }}
    >
      <summary className="about-toggle">How it works and FAQ</summary>

      <div className="about-body">
        <section className="about-section" aria-labelledby="how-it-works">
          <h2 id="how-it-works">How it works</h2>
          <ol className="steps">
            {STEPS.map((step, index) => (
              <li key={step.title} className="step">
                <span className="step-number" aria-hidden="true">
                  {index + 1}
                </span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="about-section" aria-labelledby="faq">
          <h2 id="faq">Questions</h2>
          <dl className="faq">
            {FAQ.map((item) => (
              <div key={item.question} className="faq-item">
                <dt>{item.question}</dt>
                <dd>{item.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </details>
  );
}
