import { PoolInspector } from '@/components/analytics/PoolInspector';

export default function PoolPage({ params }: { params: { id: string } }) {
    return (
        <div className="flex flex-col gap-6">
            <PoolInspector poolId={params.id} />
        </div>
    );
}
