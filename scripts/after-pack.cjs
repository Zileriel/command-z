const { cp } = require("node:fs/promises");
const path = require("node:path");

exports.default = async (context) => {
  const resources = context.packager.getResourcesDir(context.appOutDir);
  await cp(
    path.join(context.packager.projectDir, "vendor", "node"),
    path.join(resources, "node"),
    { recursive: true, verbatimSymlinks: true },
  );
};
