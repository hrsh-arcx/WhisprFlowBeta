import "dotenv/config";
import { fileURLToPath } from "node:url";
import { createApp } from "./app";
const staticRoot=fileURLToPath(new URL("./web",import.meta.url));
const {app}=await createApp(staticRoot);
const port=Number(process.env.PORT||3000);
await app.listen({host:process.env.HOST||"0.0.0.0",port});
console.log("BolSetu is ready at http://localhost:"+port+" — no API keys required.");
for(const signal of ["SIGINT","SIGTERM"])process.on(signal,()=>{void app.close().then(()=>process.exit(0));});
