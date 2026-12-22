/* From ThreeUI 1.2.0, src/shaders/landing-pages/LandingPages.tsx (MIT, see
   public/landing-pages/LICENSE-ThreeUI.txt). That file holds every ThreeUI page.
   The function below is copied from it; only the imports and the title are ours. */
import { LandingPageFrame, type LandingPageProps } from "./LandingPageFrame";
import { MENG_TO_SKETCHBOOK_TYPOGRAPHY } from "./pageRecipes";
import { splitTypographyProps, usePageTypography, type PageTypographyProps } from "./pageTypography";

export function MengToSketchbookLandingPage(props: LandingPageProps & PageTypographyProps) {
  const [type, frame] = splitTypographyProps(props);
  const customization = usePageTypography(MENG_TO_SKETCHBOOK_TYPOGRAPHY, type);
  return <LandingPageFrame {...frame} customization={customization} title="ResumeYourCareer" sourceUrl="/landing-pages/meng-to-sketchbook.html" />;
}
