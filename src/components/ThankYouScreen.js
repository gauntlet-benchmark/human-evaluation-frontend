export default function ThankYouScreen({ appName }) {
  return (
    <div className="screen">
      <div className="thankyou-card">
        <div className="thankyou-icon">&#10003;</div>
        <h1>Thank You!</h1>
        <p>
          You have completed all test cases for the <strong>{appName}</strong> evaluation.
        </p>
        <p>Your results have been submitted successfully.</p>
      </div>
    </div>
  );
}
