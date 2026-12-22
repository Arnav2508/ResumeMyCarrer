import { lazy, Suspense, useEffect, useState } from "react";
import { MengToSketchbookLandingPage } from "./threeui/MengToSketchbookLandingPage";
import "./threeui/threeui.css";

const Tool = lazy(() => import("./tool/Tool")); // loaded only when somebody opens it

// Two screens: the landing page, and the tool at #tool. The browser's back button works.
export default function App() {
  const [screen, setScreen] = useState(window.location.hash);

  useEffect(() => {
    const update = () => setScreen(window.location.hash);
    const openTool = () => { window.location.hash = "tool"; }; // sent by the button inside the sketchbook page
    window.addEventListener("hashchange", update);
    window.addEventListener("open-tool", openTool);
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("open-tool", openTool);
    };
  }, []);

  const showTool = screen === "#tool";
  const [opened, setOpened] = useState(showTool);
  if (showTool && !opened) setOpened(true);

  return (
    <>
      {!showTool && <Landing />}
      {/* The tool stays loaded while hidden, so nobody loses their results by going back. */}
      {opened && (
        <div hidden={!showTool}>
          <Suspense fallback={<p className="loading">Opening the tool...</p>}><Tool /></Suspense>
        </div>
      )}
    </>
  );
}

function Landing() {
  return (
    <div className="landing">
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
