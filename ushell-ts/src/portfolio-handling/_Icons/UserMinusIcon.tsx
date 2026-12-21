import React from "react";
import { Icon } from "ushell-common-components";

/** size in rem */
const UserMinusIcon: React.FC<{ size?: number; strokeWidth?: number }> = ({
  size = 1.5,
  strokeWidth = 1.5,
}) => <Icon name="log-out" size={size * 16} strokeWidth={strokeWidth} />;

export default UserMinusIcon;
