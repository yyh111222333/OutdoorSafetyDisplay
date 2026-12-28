<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue'
import { acceptsEvent, kinds, screens, type Alert, type AlertType, type ScreenId } from '../alerts'
import { ALERT_DURATION } from '../useDisplay'

const props = defineProps<{ active?: Alert; screen: ScreenId }>()
defineEmits<{ close: []; simulate: [type: AlertType, area: string]; end: [] }>()
const profile = screens[props.screen]
const options = (Object.keys(kinds) as AlertType[]).filter(type => acceptsEvent(props.screen, { type }))
const type = ref<AlertType>(profile.topics[0])
const area = ref(kinds[type.value].area)
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
onMounted(() => trigger.value?.focus())
</script>

<template>
  <section class="debug-panel" role="dialog" aria-labelledby="debug-title">
    <header>
      <h2 id="debug-title">{{ profile.gate }} · 插播调试</h2>
      <button type="button" class="hide" @click="$emit('close')">收起 <kbd>F8</kbd></button>
    </header>
    <form @submit.prevent="$emit('simulate', type, area)">
      <label>事件类型
        <select v-model="type" @change="area = kinds[type].area">
          <option v-for="key in options" :key="key" :value="key">{{ kinds[key].label }}</option>
        </select>
      </label>
      <label>发生地点
        <input v-model.trim="area" maxlength="18" :placeholder="kinds[type].area" autocomplete="off" />
      </label>
      <p aria-live="polite">
        <template v-if="active && !active.simulated">现场事件正在展示，暂时无法调试。</template>
        <template v-else>插播 {{ ALERT_DURATION / 1000 }} 秒后恢复轮播。可按 F8 打开面板提前结束，调试不计入正式统计。</template>
      </p>
      <div class="actions">
        <button ref="trigger" type="submit" class="primary" :disabled="!!active && !active.simulated">触发插播</button>
        <button type="button" :disabled="!active?.simulated" @click="$emit('end')">结束插播</button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.debug-panel {
  position: fixed;
  top: 14vh;
  left: 3.4vw;
  width: min(23em, 93vw);
  max-height: 82vh;
  overflow: auto;
  font-size: clamp(14px, 1vw, 19px);
  padding: 1.2em 1.35em 1.35em;
  color: #f3faff;
  background: #0c2036f7;
  border: 1px solid #466782;
  border-radius: 13px;
  box-shadow: 0 14px 50px #020b1880;
}
header, label, .actions { display: flex; align-items: center; justify-content: space-between; gap: .8em; }
h2 { margin: 0; font-size: 1.2em; }
header { padding-bottom: .9em; margin-bottom: 1em; border-bottom: 1px solid #2b485f; }
label { margin-top: .8em; color: #c4d9ea; }
button, input, select {
  appearance: auto;
  border: 1px solid #385972;
  border-radius: 6px;
  color: #f3faff;
  font: inherit;
  background: #132f48;
  padding: .55em .72em;
}
input, select { min-width: 0; flex: 1; background: #071b2d; }
button { cursor: pointer; }
button:disabled { opacity: .48; cursor: default; }
button:hover:enabled { filter: brightness(1.12); }
button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid #d6f8ff; outline-offset: 2px; }
.hide { border: 0; padding: 0; color: #b5d3e9; background: none; font-size: .9em; }
kbd { margin-left: .25em; border: 1px solid #50718b; padding: .1em .4em; border-radius: 4px; }
p { color: #a5c2d8; margin: 1.2em 0; line-height: 1.5; font-size: .85em; }
.primary { flex: 1; background: #8bdff2; border-color: #8bdff2; color: #072136; font-weight: 700; }
</style>
