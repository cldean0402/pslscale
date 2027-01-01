import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import { AboutPage } from "./AboutPage";
import { HomePage } from "./HomePage";
import { CameraPslPage } from "./CameraPslPage";
import { FreePslRatingPage } from "./FreePslRatingPage";
import { HowItWorksPage } from "./HowItWorksPage";
import { HowToImprovePslPage } from "./HowToImprovePslPage";
import { PslGlossaryPage } from "./PslGlossaryPage";
import { PslScaleChartPage } from "./PslScaleChartPage";
import { PslScoreMeaningPage } from "./PslScoreMeaningPage";
import { PslTestPage } from "./PslTestPage";
import { ContactPage } from "./ContactPage";
import { CookiesPage } from "./CookiesPage";
import { PricingPage } from "./PricingPage";
import { PrivacyPage } from "./PrivacyPage";
import { RefundPage } from "./RefundPage";
import { TermsPage } from "./TermsPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/about/": AboutPage,
  "/": HomePage,
  "/camera-psl/": CameraPslPage,
  "/free-psl-rating/": FreePslRatingPage,
  "/how-it-works/": HowItWorksPage,
  "/psl-glossary/": PslGlossaryPage,
  "/how-to-improve-psl/": HowToImprovePslPage,
  "/psl-scale-chart/": PslScaleChartPage,
  "/psl-score-meaning/": PslScoreMeaningPage,
  "/psl-test/": PslTestPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/terms/": TermsPage,
};

