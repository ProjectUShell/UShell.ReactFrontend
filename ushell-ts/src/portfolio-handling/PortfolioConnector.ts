export class PortfolioConnector {
  private static async get(url: string): Promise<any> {
    const rawResponse = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!rawResponse.ok) {
      throw new Error(`GET ${url} failed: ${rawResponse.status}`);
    }
    return rawResponse.json();
  }

  static async getPortfolioIndex(url: string): Promise<any> {
    const url1: string = url.endsWith("/")
      ? url + `PortfolioIndex.json`
      : url + "/" + `PortfolioIndex.json`;
    return this.get(url1)
      .then((r) => (Array.isArray(r) ? r : null))
      .catch((e) => {
        console.error("Loading the portfolio index failed", e);
        return null;
      });
  }
}
