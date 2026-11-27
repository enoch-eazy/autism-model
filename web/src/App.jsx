import { useModel } from "./lib/useModel.js";
import Header from "./components/Header.jsx";
import Hero from "./components/Hero.jsx";
import HowItWorks from "./components/HowItWorks.jsx";
import Comparison from "./components/Comparison.jsx";
import { DetailsSection, LimitationsSection, PerformanceSection } from "./components/ModelInfo.jsx";
import Footer from "./components/Footer.jsx";

export default function App() {
  const model = useModel();

  return (
    <>
      <a className="skip-link" href="#try">Skip to the classifier</a>
      <Header />
      <main>
        <Hero model={model} />
        <HowItWorks />
        <PerformanceSection meta={model.meta} failed={model.phase === "error"} />
        <Comparison />
        <DetailsSection />
        <LimitationsSection />
      </main>
      <Footer />
    </>
  );
}
