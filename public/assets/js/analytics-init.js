/* GA4 + Meta Pixel bootstrap. Kept in an external file (not inline in
   index.html) so the Content-Security-Policy needs no 'unsafe-inline'
   for scripts. Loaded after the gtag.js tag, before the app scripts. */
window.dataLayer = window.dataLayer || [];
function gtag(){ dataLayer.push(arguments); }
gtag('js', new Date());
gtag('config', 'G-6KNJKCBWZK', { send_page_view: false });

/* Meta Pixel */
!function(f,b,e,v,n,t,s){
  if(f.fbq)return; n=f.fbq=function(){ n.callMethod ?
    n.callMethod.apply(n,arguments) : n.queue.push(arguments); };
  if(!f._fbq)f._fbq=n; n.push=n; n.loaded=!0; n.version='2.0';
  n.queue=[]; t=b.createElement(e); t.async=!0;
  t.src=v; s=b.getElementsByTagName(e)[0];
  s.parentNode.insertBefore(t,s);
}(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '4462446554071169');
