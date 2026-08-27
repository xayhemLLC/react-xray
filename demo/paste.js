// Open https://serene-frangipane-7fd25b.netlify.app/ then paste the output of:
//   cat "$HOME/xayhem/vault/dev/react-xray/dist/index.iife.js" && echo ';const x = ReactXRay.xray({ verbose: true }); x.tree(); x.find(/./).forEach(c => console.log(c.name, c.props));'
//
// Or copy it to clipboard:
//   cat "$HOME/xayhem/vault/dev/react-xray/dist/index.iife.js" | pbcopy
//   Then paste into console and run: const x = ReactXRay.xray({ verbose: true }); x.tree();
