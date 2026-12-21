export class TabItem {
  id: string = "";
  tag: any | undefined;
  title: string | React.JSX.Element = "";
  icon?: React.ReactNode;
  canClose: boolean = true;
  renderMethod?: () => JSX.Element;
}
