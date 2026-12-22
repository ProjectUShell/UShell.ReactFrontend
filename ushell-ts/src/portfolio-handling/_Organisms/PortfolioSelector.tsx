import React from "react";
import { PortfolioChooser } from "ushell-common-components";

/**
 * @deprecated kept for older code: the portfolio chooser is the standard module 'portfolio-chooser' of
 * the CommonComponents (also under the older widgetClass 'portfolioChooser'), this one only hands over
 * to its PortfolioChooser.
 */
const PortfolioSelector: React.FC<{
  /** portfolio location; the index is 'PortfolioIndex.json' in it */
  url: string;
  onPortfolioSelected: (portfolioUrl: string) => void;
}> = ({ url, onPortfolioSelected }) => (
  <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 p-6">
    <h1 className="m-0 text-lg font-semibold">Select a portfolio</h1>
    <PortfolioChooser
      indexUrl={new URL(
        "PortfolioIndex.json",
        new URL(url.endsWith("/") ? url : url + "/", document.baseURI),
      ).href}
      onChoose={(entry) => onPortfolioSelected(entry.portfolioUrl)}
    />
  </div>
);

export default PortfolioSelector;
