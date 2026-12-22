import { useEffect, useState } from "react";
import { MengToSketchbookLandingPage } from "./threeui/MengToSketchbookLandingPage";
import "./threeui/threeui.css";
import Tool from "./Tool";

// Two screens: the landing page, and the tool at #tool. The browser's back button works.
export default function App() {
  const [screen, setScreen] = useState(window.location.hash);

  useEffect(() => {
    const update = () => setScreen(window.location.hash);
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  const showTool = screen === "#tool";
  return (
    <>
      {!showTool && <Landing />}
      {/* The tool stays loaded while hidden, so nobody loses their results by going back. */}
      <div hidden={!showTool}><Tool /></div>
    </>
  );
}

function Landing() {
  return (
    <div className="landing">
      <header className="project-bar">
        <h1>Tailor your resume to a job using only skills you can prove</h1>
        <a className="button" href="#tool">Open the tool</a>
      </header>
      <div className="shader-frame">
        <MengToSketchbookLandingPage
          headingFont="instrument-serif"
          bodyFont="newsreader"
          headingWeight="400"
          bodyWeight="400"
          primaryColor="#2b2721"
          headingSize={30}
          bodySize={20}
          headingLetterSpacing={0.010}
        />
      </div>
    </div>
  );
}
