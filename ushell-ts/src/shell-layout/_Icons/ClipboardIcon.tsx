import React from "react";
import { Icon } from "ushell-common-components";

/** size in rem */
const ClipboardIcon: React.FC<{ size?: number; strokeWidth?: number }> = ({
  size = 1,
  strokeWidth = 1.5,
}) => <Icon name="clipboard" size={size * 16} strokeWidth={strokeWidth} />;

export default ClipboardIcon;
