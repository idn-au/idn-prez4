<script lang="ts" setup>
import { computed } from "vue";
import { odrlPresentation, SCHEMA } from "~/utils/odrlPresentation";

const props = withDefaults(defineProps<{
    term: any;
    store: any;
    ancestors?: string[];
}>(), { ancestors: () => [] });

const { displayValue, values, isCollection, members, detailLink } = odrlPresentation(() => props.store);
const collection = computed(() => isCollection(props.term));
const visited = computed(() => [...props.ancestors, props.term.value]);
const constituentParties = computed(() => collection.value
    ? members(props.term).filter(member => !visited.value.includes(member.value))
    : []);
</script>

<template>
    <article class="rounded-md border bg-muted/20 p-3">
        <div class="font-medium break-words">
            <ItemLink v-if="!collection && detailLink(term)" :to="detailLink(term)">{{ displayValue(term) }}</ItemLink>
            <span v-else>{{ displayValue(term) }}</span>
        </div>
        <div v-if="collection" class="mt-1 text-sm text-muted-foreground">Party collection</div>
        <div class="mt-1 break-all text-xs text-muted-foreground">{{ term.value }}</div>
        <p v-for="description in values(SCHEMA + 'description', term)" :key="description" class="mt-2 whitespace-pre-line">{{ description }}</p>
        <div v-if="constituentParties.length" class="mt-3">
            <h6 class="text-sm font-medium">Constituent parties</h6>
            <ul class="mt-2 grid gap-2">
                <li v-for="member in constituentParties" :key="member.value">
                    <ODRLPartyDetails :term="member" :store="store" :ancestors="visited" />
                </li>
            </ul>
        </div>
    </article>
</template>
