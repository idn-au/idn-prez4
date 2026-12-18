// Run with node --test scripts/check-odrl-parties.mjs. Uses existing Vue/TS dependencies.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { parse, compileScript } from "vue/compiler-sfc";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import ts from "typescript";
import { RDFStore, node } from "prez-lib";

const root = new URL("../", import.meta.url);
const require = createRequire(import.meta.url);
const cache = new Map();

function load(relativePath) {
    if (cache.has(relativePath)) return cache.get(relativePath);
    const filename = fileURLToPath(new URL(relativePath, root));
    let source = readFileSync(filename, "utf8");
    if (relativePath.endsWith(".vue")) {
        const { descriptor } = parse(source, { filename });
        source = compileScript(descriptor, { id: relativePath, inlineTemplate: true }).content;
    }
    const { outputText } = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    const module = { exports: {} };
    const localRequire = specifier => specifier === "~/utils/odrlPresentation"
        ? load("app/utils/odrlPresentation.ts") : require(specifier);
    new Function("require", "module", "exports", outputText)(localRequire, module, module.exports);
    cache.set(relativePath, module.exports);
    return module.exports;
}

async function render(rdf) {
    const store = new RDFStore();
    store.load(rdf);
    const Agreement = load("app/components/ODRLAgreementDetails.vue").default;
    const app = createSSRApp(Agreement, { term: node("https://example.org/agreement"), store });
    for (const component of ["ODRLPartyDetails", "ODRLRuleDetails"]) {
        app.component(component, load(`app/components/${component}.vue`).default);
    }
    app.component("ItemLink", { props: ["to"], setup: (props, { slots }) => () => h("a", { href: props.to }, slots.default?.()) });
    return renderToString(app);
}

const prefixes = `
    @prefix ex: <https://example.org/> .
    @prefix odrl: <http://www.w3.org/ns/odrl/2/> .
    @prefix schema: <https://schema.org/> .
    @prefix prez: <https://prez.dev/> .
`;

for (const rule of ["permission", "prohibition", "obligation", "duty"]) {
    for (const role of ["assigner", "assignee"]) {
        for (const membership of ["forward", "inverse", "both"]) {
            test(`${rule} ${role}: ${membership} collection membership renders inline`, async () => {
                const html = await render(prefixes + `
                    ex:agreement schema:name "Demo agreement" ; odrl:${rule === "duty" ? "permission" : rule} ex:rule .
                    ${rule === "duty" ? "ex:rule odrl:duty ex:duty ." : ""}
                    ex:${rule === "duty" ? "duty" : "rule"} odrl:${role} ex:collection ; odrl:target ex:area .
                    ex:collection a odrl:PartyCollection ; schema:name "Ngaanyatjarra signatory parties" .
                    ${membership !== "inverse" ? "ex:collection schema:hasPart ex:landCouncil, ex:parna ." : ""}
                    ${membership !== "forward" ? "ex:landCouncil odrl:partOf ex:collection . ex:parna odrl:partOf ex:collection ." : ""}
                    ex:landCouncil a odrl:Party, schema:Organization ; schema:name "Ngaanyatjarra Land Council" ; prez:link "/land-council" .
                    ex:parna a odrl:Party ; schema:name "Yarnangu Ngaanyatjarraku Parna Aboriginal Corporation" .
                    ex:area schema:name "Agreement area" .
                `);
                assert.match(html, /Party collection/);
                assert.match(html, /Constituent parties/);
                assert.equal(html.split("Ngaanyatjarra Land Council").length - 1, 1);
                assert.equal(html.split("Yarnangu Ngaanyatjarraku Parna Aboriginal Corporation").length - 1, 1);
                assert.match(html, /href="\/land-council"/);
                assert.match(html, /Agreement area/);
                assert.doesNotMatch(html, /href="[^"]*collection/);
                if (rule === "duty") assert.match(html, />Duty</);
            });
        }
    }
}

test("ordinary parties remain visible without collection headings", async () => {
    const html = await render(prefixes + `
        ex:agreement odrl:permission ex:rule .
        ex:rule odrl:assignee ex:telstra .
        ex:telstra a odrl:Party, schema:Organization ; schema:name "Telstra Corporation Limited" .
    `);
    assert.match(html, /Telstra Corporation Limited/);
    assert.doesNotMatch(html, /Constituent parties|Party collection/);
});

test("cyclic memberships terminate and unnamed members retain their IRI", async () => {
    const html = await render(prefixes + `
        ex:agreement odrl:permission ex:rule .
        ex:rule odrl:assigner ex:collection ; odrl:duty ex:rule .
        ex:collection a odrl:PartyCollection ; schema:hasPart ex:collection, ex:member .
        ex:member a odrl:PartyCollection ; schema:hasPart ex:collection .
    `);
    assert.match(html, /https:\/\/example.org\/member/);
    assert.equal(html.split("Constituent parties").length - 1, 1);
});
