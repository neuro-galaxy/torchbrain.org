import Footer from "../components/Footer";
import Nav from "../components/Nav";
import Datasets from "../sections/Datasets";
import GetStarted from "../sections/GetStarted";
import Research from "../sections/Research";
import Story from "../story/Story";

function Landing() {
  return (
    <div className="pt-12 lg:pt-[52px]">
      <Nav />
      <main>
        <Story />
        <Datasets />
        <Research />
        <GetStarted />
      </main>
      <Footer />
    </div>
  );
}

export default Landing;
