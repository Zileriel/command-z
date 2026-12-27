import React from "react";
import type { AddonPageProps } from "command-z";
import { GitHubList } from "../list";

export default function Page(props: AddonPageProps) {
  return <GitHubList {...props} view="search" />;
}
