export namespace adapters {
	
	export class ClientInfo {
	    id: string;
	    displayName: string;
	    configPath: string;
	    rootKey: string;
	    detected: boolean;
	    isMsix: boolean;
	    needsAbsPath: boolean;
	
	    static createFrom(source: any = {}) {
	        return new ClientInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.displayName = source["displayName"];
	        this.configPath = source["configPath"];
	        this.rootKey = source["rootKey"];
	        this.detected = source["detected"];
	        this.isMsix = source["isMsix"];
	        this.needsAbsPath = source["needsAbsPath"];
	    }
	}
	export class DiffPreview {
	    clientId: string;
	    configPath: string;
	    beforeJson: string;
	    afterJson: string;
	
	    static createFrom(source: any = {}) {
	        return new DiffPreview(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.clientId = source["clientId"];
	        this.configPath = source["configPath"];
	        this.beforeJson = source["beforeJson"];
	        this.afterJson = source["afterJson"];
	    }
	}
	export class ImportSummary {
	    importedCount: number;
	    mergedCount: number;
	    clientsRead: string[];
	    registry: registry.Registry;
	
	    static createFrom(source: any = {}) {
	        return new ImportSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.importedCount = source["importedCount"];
	        this.mergedCount = source["mergedCount"];
	        this.clientsRead = source["clientsRead"];
	        this.registry = this.convertValues(source["registry"], registry.Registry);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace health {
	
	export class ProbeResult {
	    serverId: string;
	    healthy: boolean;
	    latencyMs: number;
	    toolCount: number;
	    toolNames: string[];
	    resolvedCommand?: string;
	    errorMessage?: string;
	
	    static createFrom(source: any = {}) {
	        return new ProbeResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.serverId = source["serverId"];
	        this.healthy = source["healthy"];
	        this.latencyMs = source["latencyMs"];
	        this.toolCount = source["toolCount"];
	        this.toolNames = source["toolNames"];
	        this.resolvedCommand = source["resolvedCommand"];
	        this.errorMessage = source["errorMessage"];
	    }
	}

}

export namespace registry {
	
	export class MCPServer {
	    id: string;
	    name: string;
	    transport: string;
	    command?: string;
	    args?: string[];
	    url?: string;
	    env?: Record<string, string>;
	    enabledIn: string[];
	
	    static createFrom(source: any = {}) {
	        return new MCPServer(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.transport = source["transport"];
	        this.command = source["command"];
	        this.args = source["args"];
	        this.url = source["url"];
	        this.env = source["env"];
	        this.enabledIn = source["enabledIn"];
	    }
	}
	export class Registry {
	    version: number;
	    servers: MCPServer[];
	
	    static createFrom(source: any = {}) {
	        return new Registry(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.version = source["version"];
	        this.servers = this.convertValues(source["servers"], MCPServer);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

