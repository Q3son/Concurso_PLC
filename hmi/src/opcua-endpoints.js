// Diagnóstico: lista los endpoints (seguridad y tipos de usuario) que ofrece el servidor OPC UA.
// Uso: node src/opcua-endpoints.js
import 'dotenv/config';
import { OPCUAClient, MessageSecurityMode, UserTokenType } from 'node-opcua';

const endpoint = process.env.OPCUA_ENDPOINT || 'opc.tcp://localhost:4840';
const client = OPCUAClient.create({ endpointMustExist: false, connectionStrategy: { maxRetry: 0 } });
try {
  await client.connect(endpoint);
  const eps = await client.getEndpoints();
  console.log(`Endpoints de ${endpoint}:`);
  for (const e of eps) {
    const tokens = (e.userIdentityTokens || []).map((t) => `${UserTokenType[t.tokenType]}${t.securityPolicyUri ? ` (${t.securityPolicyUri.split('#')[1]})` : ''}`);
    console.log(`  - ${MessageSecurityMode[e.securityMode]} / ${String(e.securityPolicyUri).split('#')[1]}  ->  usuarios: ${tokens.join(', ')}`);
  }
} catch (err) {
  console.error(`No se pudo consultar ${endpoint}: ${err.message}`);
  process.exitCode = 1;
} finally {
  await client.disconnect();
}
