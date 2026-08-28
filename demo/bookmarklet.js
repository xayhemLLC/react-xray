// Bookmarklet — drag this to your bookmarks bar.
// Minified version below loads react-xray and initializes it.
//
// To create: copy the javascript: line below into a new bookmark's URL field.

// Readable version:
// javascript:void(function(){
//   var s=document.createElement('script');
//   s.src='https://unpkg.com/@0xhex/react-xray@0.1.0/dist/index.iife.js';
//   s.onload=function(){
//     var x=ReactXRay.xray({verbose:true});
//     window.x=x;
//     x.tree();
//     console.log('[react-xray] Ready! Use window.x');
//   };
//   document.head.appendChild(s);
// }())

// Minified (copy this entire line as the bookmark URL):
// javascript:void(function(){var s=document.createElement('script');s.src='https://unpkg.com/@0xhex/react-xray@0.1.0/dist/index.iife.js';s.onload=function(){var x=ReactXRay.xray({verbose:!0});window.x=x;x.tree();console.log('[react-xray] Ready! Use window.x')};document.head.appendChild(s)}())
