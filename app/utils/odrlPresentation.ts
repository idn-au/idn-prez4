export const ODRL = "http://www.w3.org/ns/odrl/2/";
export const SCHEMA = "https://schema.org/";
const RDF_TYPE = "http://www.w3.org/1999/02/22-rdf-syntax-ns#type";
const PREZ = "https://prez.dev/";

// Resolve named nodes through the response store as well as embedded blank nodes.
export function odrlPresentation(getStore: () => any) {
    function properties(term: any): Record<string, any> {
        return {
            ...(term?.termType && getStore()?.getProperties(term) || {}),
            ...(term?.properties || {}),
        };
    }

    function objects(predicate: string, term: any): any[] {
        return properties(term)[predicate]?.objects || [];
    }

    function displayValue(term: any): string {
        if (!term) return "";
        if (term.termType === "Literal") return term.value;
        if (term.label?.value) return term.label.value;
        for (const predicate of [SCHEMA + "name", "http://www.w3.org/2004/02/skos/core#prefLabel", PREZ + "label"]) {
            const label = objects(predicate, term)[0]?.value;
            if (label) return label;
        }
        return term.value?.startsWith(ODRL) ? term.value.slice(ODRL.length) : term.value || "";
    }

    function values(predicate: string, term: any): string[] {
        return [...new Set(objects(predicate, term).map(displayValue).filter(Boolean))];
    }

    function unique(terms: any[]): any[] {
        return [...new Map(terms.map(term => [`${term.termType}:${term.value}`, term])).values()];
    }

    function isCollection(term: any): boolean {
        return objects(RDF_TYPE, term).some(type => type.value === ODRL + "PartyCollection");
    }

    function members(term: any): any[] {
        const inverse = getStore()?.getSubjects?.(ODRL + "partOf", term.value) || [];
        return unique([...objects(SCHEMA + "hasPart", term), ...inverse]);
    }

    function detailLink(term: any): string | undefined {
        return term.links?.[0]?.value || objects(PREZ + "link", term)[0]?.value;
    }

    return { objects, displayValue, values, unique, isCollection, members, detailLink };
}
