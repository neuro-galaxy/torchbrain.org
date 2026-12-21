import Nav from "../components/Nav";
import Datasets from "../sections/Datasets";
import Hero from "../sections/Hero";
import Picture from "../sections/Picture";
import { Footer, Join } from "../sections/Join";
import Research from "../sections/Research";
import { MultiDataset, Why } from "../sections/Under";
import Zooms from "../sections/Zooms";

function Landing() {
  return (
    <div id="top">
      <Nav />
      <main>
        <Hero />
        <Picture />
        <MultiDataset />
        <Why />
        <Zooms />
        <Datasets />
        <Research />
        <Join />
      </main>
      <Footer />
    </div>
  );
}

export default Landing;
