import {createClient} from '@supabase/supabase-js';
import {open,unlink} from 'node:fs/promises';
import path from 'node:path';
const {SUPABASE_URL:url,SUPABASE_SECRET_KEY:key,NOMI_MCP_REDIRECT_URI:redirect,NOMI_MCP_CREDENTIAL_FILE:file}=process.env;
if(!url||!key||!redirect||!file)throw new Error('Set SUPABASE_URL, SUPABASE_SECRET_KEY, NOMI_MCP_REDIRECT_URI and NOMI_MCP_CREDENTIAL_FILE in a trusted shell.');
const target=new URL(redirect);
if(target.protocol!=='https:'||!['chatgpt.com','chat.openai.com'].includes(target.hostname)||target.port||target.username||target.password||target.hash)throw new Error('Use the exact HTTPS ChatGPT callback shown for your app.');
const output=path.resolve(file),root=path.resolve(import.meta.dirname,'..');if(output===root||output.startsWith(root+path.sep))throw new Error('Credential file must be outside the repository.');
const handle=await open(output,'wx',0o600);
const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});let id;
try{
 const {data,error}=await client.auth.admin.oauth.createClient({client_name:'Nomi ChatGPT',redirect_uris:[redirect],grant_types:['authorization_code','refresh_token'],response_types:['code'],scope:'email',token_endpoint_auth_method:'client_secret_post'});
 if(error||!data)throw new Error('Unable to register OAuth client.');id=data.client_id;
 const allowed=await client.from('mcp_oauth_clients').insert({client_id:id});if(allowed.error)throw new Error('Unable to allowlist OAuth client.');
 await handle.writeFile(JSON.stringify({client_id:id,client_secret:data.client_secret,redirect_uri:redirect},null,2)+'\n');
 console.log('Registered ChatGPT client:',id,'Credentials saved privately to:',output);
}catch(e){if(id){await client.from('mcp_oauth_clients').delete().eq('client_id',id);await client.auth.admin.oauth.deleteClient(id);}await unlink(output).catch(()=>{});throw e;}finally{await handle.close();}
