import { runHostContractTests } from "@amll-ttml-tool/plugin-api/testing";
import { MockTrustedJsHost, createTrustedJsHostUnderTest } from "@amll-ttml-tool/plugin-sdk-js/testing";
runHostContractTests(() => {
 const host = new MockTrustedJsHost({ capabilities: ["ui.notify"], pluginId: "builtin.sync-line-timestamps", document: { revision: 0, metadata: [], lines: [{ id: "line-1", words: [{id:"word-1",text:"one",startTime:100,endTime:500,emptyBeat:0,romanText:""}], translation:"",romanization:"",isBackground:false,isDuet:false,startTime:100,endTime:500,ignoreSync:false }] } });
 return createTrustedJsHostUnderTest(host, { undo: () => host.undo() });
});
