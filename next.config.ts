import type { NextConfig } from 'next';

const privateHeaders=[
 {key:'Cache-Control',value:'private, no-store, max-age=0'},
 {key:'Referrer-Policy',value:'no-referrer'},
];
const nextConfig:NextConfig={
 async headers() { return [
  {source:'/:path*',headers:[
   {key:'X-Content-Type-Options',value:'nosniff'},
   {key:'X-Frame-Options',value:'DENY'},
   {key:'Referrer-Policy',value:'no-referrer'},
  ]},
  {source:'/staff',headers:privateHeaders},
  {source:'/track/:path*',headers:[...privateHeaders,{key:'X-Robots-Tag',value:'noindex, nofollow'}]},
  {source:'/api/staff/:path*',headers:privateHeaders},
  {source:'/api/track/:path*',headers:[...privateHeaders,{key:'X-Robots-Tag',value:'noindex, nofollow'}]},
  {source:'/api/orders',headers:privateHeaders},
 ]; },
};
export default nextConfig;
