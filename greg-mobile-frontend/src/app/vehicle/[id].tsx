import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { SpecFields, specErrors, specsToVehicle, type Specs } from '@/components/SpecFields';
import { BackHeader, Button, Empty, Screen, T } from '@/components/ui';
import { patchVehicle, setOdometer, type Vehicle } from '@/lib/data';
import { useGarage } from '@/state/GarageStore';
export default function EditVehicle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vehicle = useGarage().data.vehicles.find((v) => v.id === id);
  return vehicle ? <Form vehicle={vehicle} /> : <Screen header={<BackHeader title="Edit vehicle" />}><Empty icon="car-off" title="Vehicle not found" body="It may have been deleted." /></Screen>;
}
function Form({ vehicle: v }: { vehicle: Vehicle }) {
  const { update, today } = useGarage();
  const [specs, setSpecs] = useState<Specs>({ make: v.make, model: v.model, year: String(v.year), nickname: v.nickname, odometer: String(v.odometer), fuel: v.fuel, engine: v.engine, transmission: v.transmission, paint: v.paint ?? 'red', shape: v.shape ?? null });
  const [tried, setTried] = useState(false);
  const errors = specErrors(specs), bad = Object.values(errors).some(Boolean);
  const save = () => { if (bad) return setTried(true); const { odometer, ...rest } = specsToVehicle(specs); update((d) => patchVehicle(odometer === v.odometer ? d : setOdometer(d, v.id, odometer, today), v.id, rest)); router.dismissTo('/'); };
  return <Screen header={<BackHeader title="Edit vehicle" />} footer={<>{tried && bad ? <T v="secondary" tone="dangerText">Check the fields marked above.</T> : null}<Button title="Save changes" onPress={save} /></>}>
    <SpecFields value={specs} onChange={setSpecs} errors={tried ? errors : null} hint="You can lower the reading here if it was typed wrong." />
  </Screen>;
}
