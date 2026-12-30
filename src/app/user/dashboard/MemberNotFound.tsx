import Card from "@/components/ui/Card";
export default function MemberNotFound() {
    return (<Card>
        <Card.Body className="pt-4">
            <p className="text-muted-foreground text-sm">
                Could not load your member profile.
            </p>
        </Card.Body>
    </Card>);

}