<script lang="ts" setup>
import { computed } from "vue";
import { odrlPresentation, ODRL, SCHEMA } from "~/utils/odrlPresentation";

const props = defineProps<{
    term: any;
    store: any;
    showDescription?: boolean;
}>();

const { objects, values } = odrlPresentation(() => props.store);
const name = computed(() => values(SCHEMA + "name", props.term)[0] || props.term.label?.value || "ODRL Agreement");
const description = computed(() => values(SCHEMA + "description", props.term));
const rules = computed(() => [
    ["permission", "Permission"],
    ["prohibition", "Prohibition"],
    ["obligation", "Obligation"],
].flatMap(([predicate, kind]) => objects(ODRL + predicate, props.term).map(term => ({ term, kind }))));
</script>

<template>
    <article class="rounded-md border border-border bg-card p-4">
        <header class="mb-3">
            <h3 class="text-lg font-semibold">{{ name }}</h3>
            <div class="mt-1 break-all text-sm text-muted-foreground">{{ term.value }}</div>
            <template v-if="props.showDescription !== false">
                <p v-for="value in description" :key="value" class="mt-3 whitespace-pre-line">{{ value }}</p>
            </template>
        </header>
        <ODRLRuleDetails v-for="rule in rules" :key="rule.term.value" :term="rule.term" :kind="rule.kind" :store="store" />
    </article>
</template>
