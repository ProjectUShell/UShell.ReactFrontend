import React from "react";
import { Icon } from "ushell-common-components";

/** size in rem */
const PowerIcon: React.FC<{ size?: number; strokeWidth?: number }> = ({
  size = 1.5,
  strokeWidth = 1.5,
}) => <Icon name="power" size={size * 16} strokeWidth={strokeWidth} />;

export default PowerIcon;
