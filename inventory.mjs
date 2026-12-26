export function inventory(db){
 db.exec(`CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,name TEXT NOT NULL UNIQUE,unit TEXT NOT NULL,category TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS batches(id INTEGER PRIMARY KEY,date TEXT NOT NULL,kind TEXT NOT NULL,note TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS stock_moves(id INTEGER PRIMARY KEY,batch_id INTEGER NOT NULL REFERENCES batches(id),product_id INTEGER NOT NULL REFERENCES products(id),qty INTEGER NOT NULL CHECK(qty!=0));`);
 const qty=v=>{let s=String(v).trim();if(!/^\d{1,8}(\.\d{1,3})?$/.test(s))throw Error('Quantity needs up to 3 decimals.');let [a,b='']=s.split('.');let n=Number(a)*1000+Number(b.padEnd(3,'0'));if(!n)throw Error('Quantity must be positive.');return n;};
 function product(x){let name=String(x.name||'').trim().slice(0,100);if(!name||!['kg','litre','piece','bag'].includes(x.unit)||!['raw','oil','by-product','packaging','other'].includes(x.category))throw Error('Enter a name, unit and category.');return Number(db.prepare('INSERT INTO products(name,unit,category) VALUES(?,?,?)').run(name,x.unit,x.category).lastInsertRowid);}
 function balance(id){return Number(db.prepare('SELECT COALESCE(SUM(qty),0) n FROM stock_moves WHERE product_id=?').get(id).n);}
 function movement(x){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||isNaN(Date.parse(x.date))||new Date(x.date).toISOString().slice(0,10)!==x.date)throw Error('Invalid date.');
  if(!['opening','in','out','production'].includes(x.kind)||!Array.isArray(x.moves)||!x.moves.length||x.moves.length>50)throw Error('Invalid stock movement.');
  const moves=x.moves.map(m=>{let id=Number(m.product),p=db.prepare('SELECT * FROM products WHERE id=?').get(id);if(!p||!['in','out'].includes(m.direction))throw Error('Choose a product and direction.');return {id,n:qty(m.qty)*(m.direction==='out'?-1:1)};});
  if(x.kind==='production'&&(!moves.some(m=>m.n>0)||!moves.some(m=>m.n<0)))throw Error('Production needs measured inputs and outputs.');
  if(['opening','in'].includes(x.kind)&&moves.some(m=>m.n<0)||x.kind==='out'&&moves.some(m=>m.n>0))throw Error('Direction does not match movement.');
  db.exec('BEGIN IMMEDIATE');try{
   let sums=new Map();for(let m of moves)sums.set(m.id,(sums.get(m.id)||0)+m.n);
   for(let [id,n] of sums)if(balance(id)+n<0)throw Error('Insufficient stock for product '+id);
   let id=Number(db.prepare('INSERT INTO batches(date,kind,note) VALUES(?,?,?)').run(x.date,x.kind,String(x.note||'').slice(0,500)).lastInsertRowid);
   let insert=db.prepare('INSERT INTO stock_moves(batch_id,product_id,qty) VALUES(?,?,?)');for(let m of moves)insert.run(id,m.id,m.n);
   db.prepare('INSERT INTO events(action,ref,detail) VALUES(?,?,?)').run('stock '+x.kind,id,String(x.note||'').slice(0,500));
   db.exec('COMMIT');return id;
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 function snapshot(){return {products:db.prepare('SELECT * FROM products ORDER BY name').all().map(p=>({...p,quantity:balance(p.id)})),batches:db.prepare('SELECT * FROM batches ORDER BY date DESC,id DESC').all(),moves:db.prepare('SELECT m.*,p.name,p.unit FROM stock_moves m JOIN products p ON p.id=m.product_id').all()};}
 return {product,movement,snapshot};
}
