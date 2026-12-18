<script lang="ts" setup>
import { computed } from "vue";
import { odrlPresentation, ODRL, SCHEMA } from "~/utils/odrlPresentation";

const props = withDefaults(defineProps<{
    term: any;
    kind: string;
    store: any;
    ancestors?: string[];
}>(), { ancestors: () => [] });

const { objects, displayValue, values, unique } = odrlPresentation(() => props.store);
const fields = computed(() => [
    ["Description", values(SCHEMA + "description", props.term)],
    ["Action", values(ODRL + "action", props.term)],
    ["Citation", values(SCHEMA + "citation", props.term)],
    ["Editorial note", values("http://www.w3.org/2004/02/skos/core#editorialNote", props.term)],
].filter(([, fieldValues]) => fieldValues.length) as [string, string[]][]);
const parties = computed(() => [
    { label: "Assigner", terms: unique(objects(ODRL + "assigner", props.term)) },
    { label: "Assignee", terms: unique(objects(ODRL + "assignee", props.term)) },
].filter(field => field.terms.length));
const targets = computed(() => objects(ODRL + "target", props.term));
const visited = computed(() => [...props.ancestors, props.term.value]);
const duties = computed(() => unique(objects(ODRL + "duty", props.term))
    .filter(duty => !visited.value.includes(duty.value)));
</script>

<template>
    <section class="mt-4 border-t pt-4">
        <div class="text-sm font-medium uppercase tracking-wide text-muted-foreground">{{ kind }}</div>
        <h4 class="mt-1 font-semibold">{{ values(SCHEMA + 'name', term)[0] || kind }}</h4>
        <div class="mt-1 break-all text-sm text-muted-foreground">{{ term.value }}</div>
        <dl class="mt-3 divide-y border-t">
            <div v-for="([label, fieldValues]) in fields" :key="label" class="grid gap-1 py-3 md:grid-cols-[12rem_1fr]">
                <dt class="font-medium">{{ label }}</dt>
                <dd>
                    <div v-for="value in fieldValues" :key="value" class="whitespace-pre-line break-words">{{ value }}</div>
                </dd>
            </div>
            <div v-for="field in parties" :key="field.label" class="grid gap-2 py-3 md:grid-cols-[12rem_1fr]">
                <dt class="font-medium">{{ field.label }}</dt>
                <dd class="grid min-w-0 gap-3">
                    <ODRLPartyDetails v-for="party in field.terms" :key="party.value" :term="party" :store="store" />
                </dd>
            </div>
        </dl>
        <div v-if="targets.length" class="mt-4">
            <h5 class="font-medium">{{ targets.length === 1 ? "Target" : "Targets" }}</h5>
            <div class="mt-2 grid gap-3">
                <article v-for="target in targets" :key="target.value" class="rounded-md border bg-muted/20 p-4">
                    <div class="flex flex-wrap items-baseline justify-between gap-2">
                        <h6 class="font-semibold">{{ displayValue(target) }}</h6>
                        <ItemLink v-if="target.links?.[0]?.value" :to="target.links[0].value">See full details</ItemLink>
                    </div>
                    <div class="mt-1 break-all text-sm text-muted-foreground">{{ target.value }}</div>
                    <p
                        v-for="value in values(SCHEMA + 'description', target)"
                        :key="value"
                        class="mt-3 whitespace-pre-line break-words"
                    >{{ value }}</p>
                </article>
            </div>
        </div>

        <div v-if="duties.length" class="mt-4 border-l-2 pl-4">
            <ODRLRuleDetails v-for="duty in duties" :key="duty.value" :term="duty" kind="Duty" :store="store" :ancestors="visited" />
        </div>
    </section>
</template>
