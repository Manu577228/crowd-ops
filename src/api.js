import {base,paths,contract,readSites} from './contract.js';
export class ContractError extends Error {}
export class ApiError extends Error {constructor(status){super(status===401?'Your session is invalid or expired.':`Request failed (${status}).`);this.status=status;}}
export function createApi({fetcher=fetch,origin=base,mapping=contract,timeoutMs=45000}={}){
  const timedSignal=signal=>signal?AbortSignal.any([signal,AbortSignal.timeout(timeoutMs)]):AbortSignal.timeout(timeoutMs);
  async function post(key,body,headers={},signal){
    const result=await fetcher(origin+paths[key],{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),signal:timedSignal(signal),redirect:'error'});
    if(!result.ok)throw new ApiError(result.status);
    return result.json();
  }
  return {
    async sites(session,signal){
      if(!session?.token)throw new ApiError(401);
      const result=await fetcher(origin+paths.sites,{method:'GET',headers:mapping.authHeaders(session),signal:timedSignal(signal),redirect:'error'});
      if(!result.ok)throw new ApiError(result.status);
      return readSites(await result.json());
    },
    async login(email,password,signal){
      if(!mapping.loginResponse||!mapping.authHeaders)throw new ContractError('Authentication mapping is awaiting Swagger verification.');
      const session=mapping.loginResponse(await post('login',mapping.loginBody(email,password),{},signal));
      if(!session||typeof session.token!=='string'||!session.token)throw new ContractError('Invalid authentication response.');
      return session;
    },
    async analytics(key,context,session,signal){
      const adapter=mapping.analytics[key];
      if(!adapter||!mapping.authHeaders)throw new ContractError('API mapping awaiting Swagger verification.');
      if(!session?.token)throw new ApiError(401);
      return adapter.read(await post(key,adapter.body(context),mapping.authHeaders(session),signal));
    }
  };
}
