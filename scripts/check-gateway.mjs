if(process.env.VERCEL_ENV==="production"){
 const token=process.env.AI_GATEWAY_API_KEY||process.env.VERCEL_OIDC_TOKEN;
 if(!token)console.log("Gateway probe missing token");
 else try {
 const result=await fetch("https://ai-gateway.vercel.sh/v1/chat/completions",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({model:"openai/gpt-4.1-mini",messages:[{role:"user",content:"Say OK"}],max_tokens:5}),signal:AbortSignal.timeout(9000)});
 const body=await result.text();
 console.log("Gateway probe",result.status,body.match(/customer_verification_required|free tier|payment method|team restrictions|insufficient_credits|invalid_api_key|model_not_found|forbidden/gi)?.join(" ")??"other");
 }catch{console.log("Gateway probe network failure")}
}
