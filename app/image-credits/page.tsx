import Image from 'next/image';
import Link from 'next/link';
import products from '@/products.json';
import sources from '@/image-sources.json';

export const metadata = { title: 'Image credits | D-Store' };

export default function ImageCredits() {
  return <main style={{maxWidth:1000,margin:'0 auto',padding:'40px 24px 80px'}}>
    <Link href="/" style={{fontWeight:700}}>← Back to D-Store</Link>
    <h1 style={{margin:'32px 0 8px'}}>Image credits</h1>
    <p style={{color:'#72758d',lineHeight:1.5}}>The catalog uses real source photos. Some depict a representative item rather than the exact listed pack or brand. Images were resized and converted to JPEG for this demo.</p>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(260px,1fr))',gap:16,marginTop:28}}>
      {products.map(product=>{
        const source=sources[product.id as keyof typeof sources];
        return <article key={product.id} style={{background:'#fffdfa',border:'1px solid #e9e5dc',borderRadius:16,padding:16}}>
          <Image src={product.image} alt="" width={180} height={130} unoptimized style={{width:'100%',height:130,objectFit:'contain',background:'#f4f1e9',borderRadius:10}}/>
          <h2 style={{fontSize:18,margin:'14px 0 6px'}}>{product.name}</h2>
          <p style={{fontSize:14,margin:'0 0 10px'}}>Photo by {source.creator}</p>
          <p style={{fontSize:13,margin:0}}><a href={source.sourcePage} target="_blank" rel="noopener noreferrer" style={{textDecoration:'underline'}}>Original photo</a> · <a href={source.licenseUrl} target="_blank" rel="noopener noreferrer" style={{textDecoration:'underline'}}>{source.license}</a></p>
        </article>;
      })}
    </div>
  </main>;
}
