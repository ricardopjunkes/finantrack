import type { AIProvider, Message, Tool } from './provider.js';
import { financialTools } from './tools.js';
import { AppError } from '../utils/AppError.js';
export async function runAgent(provider:AIProvider,messages:Message[],execute:(name:string,args:unknown)=>Promise<unknown>, tools:Tool[]=financialTools){
  const evidence:{tool:string;result:unknown}[]=[];
  for(let step=0;step<4;step++){
    const answer=await provider.chat(messages,tools);
    messages.push(answer);
    if(!answer.tool_calls?.length)return {content:answer.content,evidence};
    for(const call of answer.tool_calls){
      if(evidence.length>=8)throw new AppError(422,'AGENT_LIMIT','Limite de oito consultas atingido. Faça uma pergunta mais específica.');
      const result=await execute(call.function.name,call.function.arguments);
      evidence.push({tool:call.function.name,result});
      messages.push({role:'tool',tool_name:call.function.name,content:JSON.stringify(result).slice(0,14000)});
    }
  }
  throw new AppError(422,'AGENT_LIMIT','Limite de quatro chamadas ao modelo atingido.');
}
