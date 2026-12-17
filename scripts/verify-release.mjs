import pkg from '../package.json' with { type: 'json' };
import identity from '../app.config.json' with { type: 'json' };
if (
  process.env.GITHUB_REF !== 'refs/tags/v' + pkg.version ||
  process.env.GITHUB_REPOSITORY !== identity.repository
) {
  throw new Error('The tag, product version and publisher repository must match.');
}
