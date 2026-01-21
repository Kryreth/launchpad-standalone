export default function MonitorGrid({layout,modules}){
  const cls=`monitor-grid layout-${layout}`;
  return (
    <div className={cls}>
      {Object.keys(modules).map(slot=>(
        <div key={slot} className={`monitor-slot slot-${slot}`}>
          {modules[slot]()}
        </div>
      ))}
    </div>
  );
}
